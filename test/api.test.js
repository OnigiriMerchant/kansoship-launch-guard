import test from "node:test";
import assert from "node:assert/strict";
import { scanTarget, parseScanResponse, ScanError } from "../src/api.js";
import { fixture, startServer, noSleep } from "./helpers.js";

test("parses the real live URL scan response schema", async () => {
  const live = await fixture("live-url-kansoship.json");
  const r = parseScanResponse(live, "https://kansoship.com");
  assert.equal(r.kind, "url");
  assert.equal(r.target, "https://kansoship.com/");
  assert.equal(r.score, live.report.score);
  assert.equal(r.grade, live.report.grade);
  assert.equal(typeof r.score, "number");
  assert.equal(r.checks.length, 16);
  assert.ok(r.checks.every((c) => ["pass", "warn", "fail"].includes(c.status)));
  assert.equal(r.pillars.security.score, live.report.pillars.security.score);
  assert.equal(
    r.reportUrl,
    `https://kansoship.com/r/${encodeURIComponent(live.share)}`,
  );
});

test("parses the real live GitHub repo scan response schema", async () => {
  const live = await fixture("live-github-hello-world.json");
  const r = parseScanResponse(live);
  assert.equal(r.kind, "github");
  assert.equal(r.grade, live.report.grade);
  assert.equal(r.checks.length, 16);
});

test("prefers report fields and falls back to top-level score, grade, and pillars", () => {
  const r = parseScanResponse({
    report: { kind: "url", target: "https://example.com/", checks: [] },
    score: 42,
    grade: "f",
    pillars: {
      security: { score: 47, pass: 2, warn: 0, fail: 3 },
      billing: { score: 67, pass: 1, warn: 2, fail: 0 },
      launch: { score: 37, pass: 1, warn: 1, fail: 2 },
      japan: { score: 0, pass: 0, warn: 0, fail: 3 },
    },
  });
  assert.equal(r.score, 42);
  assert.equal(r.grade, "F");
  assert.equal(r.pillars.security.score, 47);
  assert.equal(r.pillars.japan.fail, 3);
});

test("rejects malformed responses", () => {
  assert.throws(() => parseScanResponse({}), ScanError);
  assert.throws(
    () => parseScanResponse({ report: { score: "high", checks: [], grade: "A", pillars: {} } }),
    /score/,
  );
  assert.throws(
    () => parseScanResponse({ report: { score: 80, grade: "B", pillars: {} } }),
    /checks/,
  );
  assert.throws(
    () => parseScanResponse({ report: { score: 140, checks: [], grade: "A", pillars: {} } }),
    /score/,
  );
  assert.throws(
    () => parseScanResponse({ report: { score: 80, checks: [], pillars: {} } }),
    /grade/,
  );
  assert.throws(
    () => parseScanResponse({ report: { score: 80, checks: [], grade: "A" } }),
    /pillars/,
  );
});

test("POSTs {url} as JSON to /api/scan and returns the parsed report", async () => {
  const live = await fixture("live-url-example.json");
  const srv = await startServer(() => ({ status: 200, body: live }));
  try {
    const r = await scanTarget("https://example.com", {
      apiBase: srv.base,
      sleepImpl: noSleep,
    });
    assert.equal(r.score, live.report.score);
    assert.equal(srv.requests.length, 1);
    assert.equal(srv.requests[0].method, "POST");
    assert.equal(srv.requests[0].url, "/api/scan");
    assert.match(srv.requests[0].headers["content-type"], /application\/json/);
    assert.deepEqual(JSON.parse(srv.requests[0].body), {
      url: "https://example.com",
    });
  } finally {
    await srv.close();
  }
});

test("retries on 5xx (Cloudflare HTML 502) and succeeds on a later attempt", async () => {
  const live = await fixture("live-url-kansoship.json");
  const srv = await startServer((req, body, n) =>
    n < 3
      ? {
          status: 502,
          headers: { "Content-Type": "text/html" },
          body: "<html>502 Bad gateway</html>",
        }
      : { status: 200, body: live },
  );
  const logs = [];
  try {
    const r = await scanTarget("https://kansoship.com", {
      apiBase: srv.base,
      retries: 2,
      sleepImpl: noSleep,
      log: (m) => logs.push(m),
    });
    assert.equal(r.score, live.report.score);
    assert.equal(srv.requests.length, 3);
    assert.equal(logs.length, 2);
  } finally {
    await srv.close();
  }
});

test("gives up after retries on persistent 5xx, with a GitHub hint for repo targets", async () => {
  const srv = await startServer(() => ({
    status: 502,
    headers: { "Content-Type": "text/html" },
    body: "bad gateway",
  }));
  try {
    await assert.rejects(
      scanTarget("https://github.com/vercel/next.js", {
        apiBase: srv.base,
        retries: 2,
        sleepImpl: noSleep,
      }),
      (err) =>
        err instanceof ScanError &&
        err.status === 502 &&
        /deployed site URL/.test(err.message),
    );
    assert.equal(srv.requests.length, 3);
  } finally {
    await srv.close();
  }
});

test("does not retry 4xx API errors and explains the error code", async () => {
  const srv = await startServer(() => ({
    status: 400,
    body: { error: "invalid_url" },
  }));
  try {
    await assert.rejects(
      scanTarget("not a url", {
        apiBase: srv.base,
        retries: 2,
        sleepImpl: noSleep,
      }),
      (err) =>
        err.code === "invalid_url" && /public http\(s\) URL/.test(err.message),
    );
    assert.equal(srv.requests.length, 1);
  } finally {
    await srv.close();
  }
});

test("retries 429 rate limiting", async () => {
  const live = await fixture("live-url-example.json");
  const srv = await startServer((req, body, n) =>
    n === 1
      ? { status: 429, body: { error: "rate_limited" } }
      : { status: 200, body: live },
  );
  try {
    const r = await scanTarget("https://example.com", {
      apiBase: srv.base,
      sleepImpl: noSleep,
    });
    assert.equal(r.score, live.report.score);
    assert.equal(srv.requests.length, 2);
  } finally {
    await srv.close();
  }
});

test("times out slow responses and reports a timeout error", async () => {
  const srv = await startServer(async () => {
    await new Promise((r) => setTimeout(r, 300));
    return { status: 200, body: {} };
  });
  try {
    await assert.rejects(
      scanTarget("https://example.com", {
        apiBase: srv.base,
        timeoutMs: 50,
        retries: 1,
        sleepImpl: noSleep,
      }),
      (err) => err.code === "timeout",
    );
    assert.equal(srv.requests.length, 2);
  } finally {
    await srv.close();
  }
});

test("handles connection refused as a network error", async () => {
  await assert.rejects(
    scanTarget("https://example.com", {
      apiBase: "http://127.0.0.1:9",
      retries: 0,
      sleepImpl: noSleep,
    }),
    (err) => err.code === "network_error",
  );
});

test("non-JSON 200 response is a bad_response error", async () => {
  const srv = await startServer(() => ({
    status: 200,
    headers: { "Content-Type": "text/html" },
    body: "<html></html>",
  }));
  try {
    await assert.rejects(
      scanTarget("https://example.com", { apiBase: srv.base, retries: 0 }),
      (err) => err.code === "bad_response",
    );
  } finally {
    await srv.close();
  }
});

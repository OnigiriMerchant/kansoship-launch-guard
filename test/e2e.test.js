import test from "node:test";
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdtemp, readFile, writeFile, access } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { fixture, startServer } from "./helpers.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const bundle = path.join(here, "..", "action", "index.js");

function runAction(env) {
  return new Promise((resolve) => {
    execFile(
      process.execPath,
      [bundle],
      { env: { ...process.env, ...env } },
      (err, stdout, stderr) => {
        resolve({ code: err ? err.code : 0, stdout, stderr });
      },
    );
  });
}

function parseOutputs(text) {
  const out = {};
  const lines = text.split("\n");
  for (let i = 0; i < lines.length; i++) {
    const m = /^([\w-]+)<<(.+)$/.exec(lines[i]);
    if (m) {
      const buf = [];
      i++;
      while (i < lines.length && lines[i] !== m[2]) buf.push(lines[i++]);
      out[m[1]] = buf.join("\n");
    } else if (lines[i].includes("=")) {
      const idx = lines[i].indexOf("=");
      out[lines[i].slice(0, idx)] = lines[i].slice(idx + 1);
    }
  }
  return out;
}

test("bundled action exists", async () => {
  await access(bundle);
});

test("bundled action: PR run writes outputs + step summary, comments once, updates on rerun, fails gate", async () => {
  const live = await fixture("live-url-example.json");
  const comments = [];
  const srv = await startServer((req, body) => {
    if (req.url === "/api/scan") return { status: 200, body: live };
    if (
      req.method === "GET" &&
      req.url.startsWith("/repos/acme/app/issues/7/comments")
    )
      return { status: 200, body: comments };
    if (req.method === "POST") {
      const c = { id: comments.length + 1, body: JSON.parse(body).body };
      comments.push(c);
      return { status: 201, body: c };
    }
    if (req.method === "PATCH") {
      comments[0].body = JSON.parse(body).body;
      return { status: 200, body: comments[0] };
    }
    return { status: 404, body: {} };
  });
  const dir = await mkdtemp(path.join(tmpdir(), "klg-e2e-"));
  const event = path.join(dir, "event.json");
  await writeFile(event, JSON.stringify({ pull_request: { number: 7 } }));
  try {
    const results = [];
    for (let i = 0; i < 2; i++) {
      const outFile = path.join(dir, `out${i}.txt`);
      const sumFile = path.join(dir, `sum${i}.md`);
      await writeFile(outFile, "");
      await writeFile(sumFile, "");
      results.push(
        await runAction({
          GITHUB_ACTIONS: "true",
          GITHUB_EVENT_NAME: "pull_request",
          GITHUB_EVENT_PATH: event,
          GITHUB_REPOSITORY: "acme/app",
          GITHUB_API_URL: srv.base,
          GITHUB_OUTPUT: outFile,
          GITHUB_STEP_SUMMARY: sumFile,
          INPUT_URL: "https://example.com",
          "INPUT_API-BASE": srv.base,
          "INPUT_GITHUB-TOKEN": "tok",
        }),
      );
      results[i].outputs = parseOutputs(await readFile(outFile, "utf8"));
      results[i].summary = await readFile(sumFile, "utf8");
    }
    for (const r of results) {
      assert.equal(r.code, 1, r.stdout + r.stderr);
      assert.equal(r.outputs.score, "42");
      assert.equal(r.outputs.grade, "F");
      assert.equal(r.outputs.passed, "false");
      assert.equal(r.outputs["critical-count"], String(live.report.checks.filter((c) => c.status === "fail").length));
      assert.match(r.outputs["report-url"], /^http:\/\/127\.0\.0\.1:\d+\/r\//);
      assert.equal(r.outputs.share, live.share);
      assert.equal(
        r.outputs["badge-url"],
        `${srv.base}/api/badge?r=${encodeURIComponent(live.share)}`,
      );
      assert.ok(
        r.summary.includes(
          `[![KansoShip Launch Readiness](${srv.base}/api/badge?r=${encodeURIComponent(live.share)})](${r.outputs["report-url"]})`,
        ),
      );
      assert.ok(
        comments.every((c) =>
          c.body.includes(
            `[![KansoShip Launch Readiness](${srv.base}/api/badge?r=${encodeURIComponent(live.share)})](${r.outputs["report-url"]})`,
          ),
        ),
      );
      assert.match(r.outputs["summary-markdown"], /KansoShip Launch Guard/);
      assert.match(r.summary, /Category breakdown/);
      assert.match(r.stdout, /::error::KansoShip Launch Guard: Score 42/);
    }
    assert.match(results[0].stdout, /Created KansoShip Launch Guard comment/);
    assert.match(
      results[1].stdout,
      /Updated existing KansoShip Launch Guard comment/,
    );
    assert.equal(comments.length, 1);
    assert.match(comments[0].body, /^<!-- kansoship-launch-guard -->/);
  } finally {
    await srv.close();
  }
});

test("bundled action: passes with relaxed gate and exits 0", async () => {
  const live = await fixture("live-url-example.json");
  const srv = await startServer(() => ({ status: 200, body: live }));
  try {
    const r = await runAction({
      INPUT_URL: "https://example.com",
      "INPUT_API-BASE": srv.base,
      "INPUT_MIN-SCORE": "40",
      "INPUT_FAIL-ON-CRITICAL": "false",
      GITHUB_EVENT_NAME: "push",
    });
    assert.equal(r.code, 0, r.stdout + r.stderr);
    assert.match(r.stdout, /passed with score 42/);
  } finally {
    await srv.close();
  }
});

test("bundled action: a 100 score from the API passes the default gate", async () => {
  const live = await fixture("live-url-kansoship.json");
  const srv = await startServer(() => ({ status: 200, body: live }));
  try {
    const r = await runAction({
      INPUT_URL: "https://kansoship.com",
      "INPUT_API-BASE": srv.base,
      GITHUB_EVENT_NAME: "push",
    });
    assert.equal(r.code, 0, r.stdout + r.stderr);
    assert.match(r.stdout, /passed with score 100\/100 \(grade A\)/);
  } finally {
    await srv.close();
  }
});

test("bundled action: API error exits 2 with a clear message", async () => {
  const srv = await startServer(() => ({
    status: 400,
    body: { error: "blocked_target" },
  }));
  try {
    const r = await runAction({
      INPUT_URL: "http://localhost:3000",
      "INPUT_API-BASE": srv.base,
    });
    assert.equal(r.code, 2);
    assert.match(r.stdout + r.stderr, /blocked_target/);
  } finally {
    await srv.close();
  }
});

test("bundled action: invalid input exits 2", async () => {
  const r = await runAction({
    INPUT_URL: "https://example.com",
    "INPUT_MIN-SCORE": "500",
  });
  assert.equal(r.code, 2);
  assert.match(r.stdout + r.stderr, /min-score/);
});

import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import {
  upsertPrComment,
  readEventContext,
  findExistingComment,
} from "../src/github.js";
import { COMMENT_MARKER } from "../src/summary.js";
import { startServer } from "./helpers.js";

function fakeGitHub(initial = []) {
  const comments = initial.map((c, i) => ({ id: i + 1, ...c }));
  const calls = [];
  const handler = (req, body) => {
    calls.push({ method: req.method, url: req.url });
    const u = new URL(req.url, "http://x");
    if (req.method === "GET" && /\/issues\/\d+\/comments$/.test(u.pathname)) {
      const page = Number(u.searchParams.get("page") || 1);
      const per = Number(u.searchParams.get("per_page") || 30);
      return {
        status: 200,
        body: comments.slice((page - 1) * per, page * per),
      };
    }
    if (req.method === "POST" && /\/issues\/\d+\/comments$/.test(u.pathname)) {
      const c = {
        id: comments.length + 1,
        body: JSON.parse(body).body,
        html_url: "https://github.com/x/y/pull/7#c",
      };
      comments.push(c);
      return { status: 201, body: c };
    }
    const m = /\/issues\/comments\/(\d+)$/.exec(u.pathname);
    if (req.method === "PATCH" && m) {
      const c = comments.find((x) => x.id === Number(m[1]));
      c.body = JSON.parse(body).body;
      return { status: 200, body: c };
    }
    return { status: 404, body: { message: "not found" } };
  };
  return { comments, calls, handler };
}

const prCtx = (apiUrl) => ({
  eventName: "pull_request",
  repository: "acme/app",
  apiUrl,
  prNumber: 7,
});

test("creates a comment when none with the marker exists", async () => {
  const gh = fakeGitHub([{ body: "unrelated review comment" }]);
  const srv = await startServer(gh.handler);
  try {
    const r = await upsertPrComment({
      ctx: prCtx(srv.base),
      token: "tok",
      body: COMMENT_MARKER + "\nfirst",
    });
    assert.equal(r.action, "created");
    assert.equal(gh.comments.length, 2);
    assert.equal(srv.requests[0].headers.authorization, "Bearer tok");
  } finally {
    await srv.close();
  }
});

test("updates the existing marker comment instead of creating duplicates across runs", async () => {
  const gh = fakeGitHub([]);
  const srv = await startServer(gh.handler);
  try {
    const a = await upsertPrComment({
      ctx: prCtx(srv.base),
      token: "tok",
      body: COMMENT_MARKER + "\nrun 1",
    });
    const b = await upsertPrComment({
      ctx: prCtx(srv.base),
      token: "tok",
      body: COMMENT_MARKER + "\nrun 2",
    });
    const c = await upsertPrComment({
      ctx: prCtx(srv.base),
      token: "tok",
      body: COMMENT_MARKER + "\nrun 3",
    });
    assert.deepEqual(
      [a.action, b.action, c.action],
      ["created", "updated", "updated"],
    );
    const ours = gh.comments.filter((x) => x.body.includes(COMMENT_MARKER));
    assert.equal(ours.length, 1);
    assert.match(ours[0].body, /run 3/);
    assert.equal(gh.calls.filter((x) => x.method === "POST").length, 1);
  } finally {
    await srv.close();
  }
});

test("finds the marker comment on a later page", async () => {
  const many = Array.from({ length: 150 }, (_, i) => ({
    body: `comment ${i}`,
  }));
  many[130] = { body: `hello ${COMMENT_MARKER}` };
  const gh = fakeGitHub(many);
  const srv = await startServer(gh.handler);
  try {
    const hit = await findExistingComment({
      fetchImpl: fetch,
      apiUrl: srv.base,
      repository: "acme/app",
      prNumber: 7,
      token: "tok",
    });
    assert.equal(hit.id, 131);
  } finally {
    await srv.close();
  }
});

test("skips when disabled, not a PR, missing PR number, or missing token", async () => {
  const base = {
    apiUrl: "http://127.0.0.1:9",
    repository: "acme/app",
    prNumber: 7,
  };
  assert.equal(
    (
      await upsertPrComment({
        ctx: { ...base, eventName: "pull_request" },
        token: "t",
        body: "x",
        enabled: false,
      })
    ).action,
    "skipped",
  );
  assert.equal(
    (
      await upsertPrComment({
        ctx: { ...base, eventName: "push" },
        token: "t",
        body: "x",
      })
    ).action,
    "skipped",
  );
  assert.equal(
    (
      await upsertPrComment({
        ctx: { ...base, eventName: "pull_request", prNumber: null },
        token: "t",
        body: "x",
      })
    ).action,
    "skipped",
  );
  assert.equal(
    (
      await upsertPrComment({
        ctx: { ...base, eventName: "pull_request" },
        token: "",
        body: "x",
      })
    ).action,
    "skipped",
  );
});

test("surfaces API errors (e.g. read-only token 403)", async () => {
  const srv = await startServer((req) =>
    req.method === "GET"
      ? { status: 200, body: [] }
      : {
          status: 403,
          body: { message: "Resource not accessible by integration" },
        },
  );
  try {
    await assert.rejects(
      upsertPrComment({ ctx: prCtx(srv.base), token: "tok", body: "x" }),
      /HTTP 403/,
    );
  } finally {
    await srv.close();
  }
});

test("reads PR number from the event payload", async () => {
  const dir = await mkdtemp(path.join(tmpdir(), "klg-ev-"));
  const file = path.join(dir, "event.json");
  await writeFile(
    file,
    JSON.stringify({
      pull_request: { number: 42 },
      repository: { full_name: "acme/app" },
    }),
  );
  const ctx = await readEventContext({
    GITHUB_EVENT_NAME: "pull_request",
    GITHUB_EVENT_PATH: file,
  });
  assert.equal(ctx.prNumber, 42);
  assert.equal(ctx.repository, "acme/app");
  assert.equal(ctx.apiUrl, "https://api.github.com");
});

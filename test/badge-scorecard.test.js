import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { execFile } from "node:child_process";
import {
  buildSummaryMarkdown,
  buildCommentBody,
  badgeMarkdown,
  badgeUrlFor,
  liveBadgeUrl,
  scorecardUrl,
  shieldsUrl,
  COMMENT_MARKER,
} from "../src/summary.js";
import { parseScanResponse } from "../src/api.js";
import { evaluate } from "../src/evaluate.js";
import { run } from "../src/main.js";
import { fixture, startServer } from "./helpers.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const FIXTURE = "live-url-kansoship.json";

async function shared(apiBase = "https://kansoship.com") {
  const live = await fixture(FIXTURE);
  const report = parseScanResponse(live, apiBase);
  return { live, report, result: evaluate(report) };
}

function baseConfig(apiBase, extra = {}) {
  return {
    target: "https://kansoship.com",
    apiBase,
    minScore: 75,
    failOnCritical: true,
    commentOnPr: false,
    language: "en",
    timeoutMs: 5000,
    retries: 0,
    githubToken: "",
    ...extra,
  };
}

test("v1.1: reportUrl points to /r/<token> and URL-encodes the token", async () => {
  const { live, report } = await shared();
  assert.equal(report.share, live.share);
  assert.equal(
    report.reportUrl,
    `https://kansoship.com/r/${encodeURIComponent(live.share)}`,
  );
  assert.ok(!report.reportUrl.includes("/?r="));

  const weird = parseScanResponse(
    { ...(await fixture(FIXTURE)), share: "a+b/c=d?e&f g" },
    "https://kansoship.com/",
  );
  assert.equal(
    weird.reportUrl,
    "https://kansoship.com/r/a%2Bb%2Fc%3Dd%3Fe%26f%20g",
  );
  assert.equal(
    scorecardUrl("a+b/c", "https://kansoship.com///"),
    "https://kansoship.com/r/a%2Bb%2Fc",
  );
});

test("v1.1: custom api-base is respected in /r/ and badge URLs", async () => {
  const base = "https://staging.example.com";
  const { live, report } = await shared(base);
  const tok = encodeURIComponent(live.share);
  assert.equal(report.reportUrl, `${base}/r/${tok}`);
  const md = buildSummaryMarkdown(report, evaluate(report), { apiBase: base });
  assert.ok(
    md.includes(
      `[![KansoShip Launch Readiness](${base}/api/badge?r=${tok})](${base}/r/${tok})`,
    ),
  );
});

test("v1.1: step summary embeds the live SVG badge linked to the /r/<token> scorecard", async () => {
  const { live, report, result } = await shared();
  const tok = encodeURIComponent(live.share);
  const md = buildSummaryMarkdown(report, result);
  const expected = `[![KansoShip Launch Readiness](https://kansoship.com/api/badge?r=${tok})](https://kansoship.com/r/${tok})`;
  assert.ok(md.includes(expected), md.split("\n").slice(0, 4).join("\n"));
  assert.ok(!md.includes("img.shields.io"), "no shields.io badge when a share token exists");
  assert.ok(!md.includes("kansoship.com/?r="), "no legacy /?r= links");
  assert.ok(
    md.includes(
      `[Open the full shareable report on KansoShip](https://kansoship.com/r/${tok})`,
    ),
  );
  assert.equal(liveBadgeUrl(live.share), `https://kansoship.com/api/badge?r=${tok}`);
});

test("v1.1: PR comment embeds the same live SVG badge and scorecard link", async () => {
  const { live, report, result } = await shared();
  const tok = encodeURIComponent(live.share);
  const body = buildCommentBody(report, result);
  assert.ok(body.startsWith(COMMENT_MARKER + "\n"));
  assert.ok(
    body.includes(
      `[![KansoShip Launch Readiness](https://kansoship.com/api/badge?r=${tok})](https://kansoship.com/r/${tok})`,
    ),
  );
  assert.ok(!body.includes("img.shields.io"));
});

test("v1.1: live badge also renders for Japanese summaries", async () => {
  const { live, report, result } = await shared();
  const md = buildSummaryMarkdown(report, result, { language: "ja" });
  assert.ok(
    md.includes(
      `![KansoShip Launch Readiness](https://kansoship.com/api/badge?r=${encodeURIComponent(live.share)})`,
    ),
  );
  assert.ok(md.includes("日本市場と法務"));
});

test("v1.1: falls back to the shields.io badge and api base when share is missing", async () => {
  const { report, result } = await shared();
  const noShare = { ...report, share: "", reportUrl: "https://kansoship.com" };
  const shields = shieldsUrl(result.score, result.grade, result.passed);
  const md = buildSummaryMarkdown(noShare, result);
  assert.ok(md.includes(`![score](${shields})`));
  assert.ok(!md.includes("/api/badge"));
  assert.ok(!md.includes("/r/"));
  assert.ok(
    md.includes(
      "[Open the full shareable report on KansoShip](https://kansoship.com)",
    ),
  );
  assert.ok(buildCommentBody(noShare, result).includes(`![score](${shields})`));
  assert.equal(badgeMarkdown(noShare, result), `![score](${shields})`);
  assert.equal(badgeUrlFor(noShare, result), shields);

  // A response that never had a "share" field parses to the api base and no token.
  const raw = { ...(await fixture(FIXTURE)) };
  delete raw.share;
  const parsed = parseScanResponse(raw);
  assert.equal(parsed.share, "");
  assert.equal(parsed.reportUrl, "https://kansoship.com");
  assert.ok(
    buildSummaryMarkdown(parsed, evaluate(parsed)).includes(
      "![score](https://img.shields.io/badge/",
    ),
  );
});

test("v1.1: run() writes report-url (/r/), share and badge-url outputs and the live badge to the step summary", async () => {
  const live = await fixture(FIXTURE);
  const srv = await startServer((req) =>
    req.url === "/api/scan" ? { status: 200, body: live } : { status: 404, body: {} },
  );
  const dir = await mkdtemp(path.join(tmpdir(), "klg-v11-"));
  const out = path.join(dir, "out.txt");
  const sum = path.join(dir, "sum.md");
  await writeFile(out, "");
  try {
    const res = await run(baseConfig(srv.base), {
      env: { GITHUB_OUTPUT: out, GITHUB_STEP_SUMMARY: sum },
    });
    const tok = encodeURIComponent(live.share);
    assert.equal(res.outputs["report-url"], `${srv.base}/r/${tok}`);
    assert.equal(res.outputs.share, live.share);
    assert.equal(res.outputs["badge-url"], `${srv.base}/api/badge?r=${tok}`);
    const summary = await readFile(sum, "utf8");
    assert.ok(
      summary.includes(
        `[![KansoShip Launch Readiness](${srv.base}/api/badge?r=${tok})](${srv.base}/r/${tok})`,
      ),
    );
    const outputs = await readFile(out, "utf8");
    assert.ok(outputs.includes(`report-url=${srv.base}/r/${tok}\n`));
    assert.ok(outputs.includes(`badge-url=${srv.base}/api/badge?r=${tok}\n`));
  } finally {
    await srv.close();
  }
});

test("v1.1: run() without a share token keeps shields.io fallback outputs", async () => {
  const live = { ...(await fixture(FIXTURE)) };
  delete live.share;
  const srv = await startServer(() => ({ status: 200, body: live }));
  try {
    const res = await run(
      baseConfig(srv.base, { minScore: 0, failOnCritical: false }),
      { env: {} },
    );
    assert.equal(res.outputs["report-url"], srv.base);
    assert.equal(res.outputs.share, "");
    assert.match(res.outputs["badge-url"], /^https:\/\/img\.shields\.io\/badge\//);
    assert.match(res.markdown, /!\[score\]\(https:\/\/img\.shields\.io\/badge\//);
  } finally {
    await srv.close();
  }
});

test("v1.1: bundled action emits empty share/badge-url and exits 2 when the scan fails", async () => {
  const srv = await startServer(() => ({ status: 400, body: { error: "blocked_target" } }));
  const dir = await mkdtemp(path.join(tmpdir(), "klg-v11-err-"));
  const out = path.join(dir, "out.txt");
  await writeFile(out, "");
  try {
    const bundle = path.join(here, "..", "action", "index.js");
    const code = await new Promise((resolve) =>
      execFile(
        process.execPath,
        [bundle],
        {
          env: {
            ...process.env,
            INPUT_URL: "http://localhost:3000",
            "INPUT_API-BASE": srv.base,
            GITHUB_OUTPUT: out,
          },
        },
        (err) => resolve(err ? err.code : 0),
      ),
    );
    assert.equal(code, 2);
    const text = await readFile(out, "utf8");
    assert.match(text, /^share=$/m);
    assert.match(text, /^badge-url=$/m);
    assert.match(text, /^report-url=$/m);
  } finally {
    await srv.close();
  }
});

test("v1.1: action.yml declares the new outputs and documents /r/<share>", async () => {
  const yml = await readFile(path.join(here, "..", "action.yml"), "utf8");
  for (const key of [
    "score",
    "grade",
    "passed",
    "critical-count",
    "report-url",
    "summary-markdown",
    "share",
    "badge-url",
  ])
    assert.match(yml, new RegExp(`^  ${key}:$`, "m"), key);
  assert.match(yml, /<api-base>\/r\/<share>/);
  const pkg = JSON.parse(
    await readFile(path.join(here, "..", "package.json"), "utf8"),
  );
  assert.equal(pkg.version, "1.1.0");
});

import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import {
  buildSummaryMarkdown,
  buildCommentBody,
  escapeCell,
  COMMENT_MARKER,
  shieldsUrl,
} from "../src/summary.js";
import { parseScanResponse } from "../src/api.js";
import { evaluate } from "../src/evaluate.js";
import { setOutputs, writeStepSummary } from "../src/main.js";
import { fixture } from "./helpers.js";

async function setup(name = "live-url-example.json") {
  const report = parseScanResponse(await fixture(name));
  return { report, result: evaluate(report) };
}

test("step summary contains badge, verdict, categories, findings, Japan callout and CTA", async () => {
  const { report, result } = await setup();
  const md = buildSummaryMarkdown(report, result, {
    minScore: 75,
    failOnCritical: true,
  });
  assert.match(md, /^## 🛡️ KansoShip Launch Guard/);
  assert.match(md, /\[!\[KansoShip Launch Readiness\]\(https:\/\/kansoship\.com\/api\/badge\?r=/);
  assert.match(md, /\*\*❌ Failed\*\*/);
  assert.match(md, /Score \*\*42\/100\*\* \(grade \*\*F\*\*\)/);
  for (const cat of [
    "Security & Secrets",
    "Billing & Auth Hygiene",
    "Launch & SEO Readiness",
    "Japan Market / Legal",
  ])
    assert.ok(md.includes(cat), cat);
  assert.match(md, /Privacy policy \(critical\)/);
  assert.match(md, /Title and meta description \(warning\)/);
  assert.match(md, /🇯🇵 \*\*Japan check:\*\*/);
  assert.match(
    md,
    /\[Open the full shareable report on KansoShip\]\(https:\/\/kansoship\.com\/r\//,
  );
  assert.match(md, /Automated Launch Pack/);
});

test("Japanese labels appear when language=ja", async () => {
  const { report, result } = await setup();
  const md = buildSummaryMarkdown(report, result, { language: "ja" });
  assert.ok(md.includes("日本市場と法務"));
  assert.ok(md.includes("特定商取引法に基づく表記"));
});

test("passing summary has no failure reasons", async () => {
  const { report, result } = await setup("live-url-kansoship.json");
  assert.equal(result.passed, true);
  const md = buildSummaryMarkdown(report, result);
  assert.match(md, /\*\*✅ Passed\*\*/);
  assert.match(md, /Score \*\*100\/100\*\* \(grade \*\*A\*\*\)/);
  assert.ok(!md.includes("Why it failed"));
  assert.match(md, /All 16 checks passed/);
});

test("comment body starts with the idempotency marker", async () => {
  const { report, result } = await setup();
  assert.ok(buildCommentBody(report, result).startsWith(COMMENT_MARKER + "\n"));
  assert.equal(COMMENT_MARKER, "<!-- kansoship-launch-guard -->");
});

test("escapes pipes, newlines and angle brackets in table cells", () => {
  assert.equal(escapeCell("a|b\nc <x>"), "a\\|b c &lt;x&gt;");
});

test("badge colour reflects pass/fail", () => {
  assert.match(shieldsUrl(95, "A", true), /brightgreen$/);
  assert.match(shieldsUrl(68, "D", false), /orange$/);
  assert.match(shieldsUrl(40, "F", false), /red$/);
});

test("writes outputs (multiline summary) and step summary files", async () => {
  const dir = await mkdtemp(path.join(tmpdir(), "klg-"));
  const out = path.join(dir, "out.txt");
  const sum = path.join(dir, "sum.md");
  await setOutputs(
    { score: 68, passed: "false", "summary-markdown": "line1\nline2" },
    { GITHUB_OUTPUT: out },
  );
  const text = await readFile(out, "utf8");
  assert.match(
    text,
    /^score=68\npassed=false\nsummary-markdown<<KANSO_EOF\nline1\nline2\nKANSO_EOF\n$/,
  );
  assert.equal(
    await writeStepSummary("# hi", { GITHUB_STEP_SUMMARY: sum }),
    true,
  );
  assert.equal(await readFile(sum, "utf8"), "# hi\n");
  assert.equal(await writeStepSummary("# hi", {}), false);
});

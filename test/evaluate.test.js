import test from "node:test";
import assert from "node:assert/strict";
import {
  evaluate,
  gradeFor,
  pillarBreakdown,
  recomputeScore,
} from "../src/evaluate.js";
import { parseScanResponse } from "../src/api.js";
import { readConfig, normalizeTarget, InputError } from "../src/inputs.js";
import { fixture } from "./helpers.js";

async function live(name) {
  return parseScanResponse(await fixture(name));
}

test("catalog weights reproduce the live API score (pass + half warn)", async () => {
  for (const f of [
    "live-url-kansoship.json",
    "live-url-example.json",
    "live-github-hello-world.json",
  ]) {
    const r = await live(f);
    assert.equal(recomputeScore(r.checks), r.score, f);
  }
});

test("grade boundaries", () => {
  assert.equal(gradeFor(100), "A");
  assert.equal(gradeFor(90), "A");
  assert.equal(gradeFor(89), "B");
  assert.equal(gradeFor(80), "B");
  assert.equal(gradeFor(70), "C");
  assert.equal(gradeFor(60), "D");
  assert.equal(gradeFor(59), "F");
  assert.equal(gradeFor(0), "F");
});

test("default gate fails kansoship.com live result (68 < 75 and 3 critical)", async () => {
  const res = evaluate(await live("live-url-kansoship.json"));
  assert.equal(res.passed, false);
  assert.equal(res.grade, "D");
  assert.equal(res.criticalCount, 3);
  assert.equal(res.reasons.length, 2);
});

test("min-score and fail-on-critical are independent gates", async () => {
  const r = await live("live-url-kansoship.json");
  assert.equal(
    evaluate(r, { minScore: 60, failOnCritical: false }).passed,
    true,
  );
  assert.equal(
    evaluate(r, { minScore: 60, failOnCritical: true }).passed,
    false,
  );
  assert.equal(
    evaluate(r, { minScore: 69, failOnCritical: false }).passed,
    false,
  );
  assert.equal(
    evaluate(r, { minScore: 68, failOnCritical: false }).passed,
    true,
    "score equal to min-score passes",
  );
});

test("a report with no failures passes when score meets threshold", () => {
  const report = {
    score: 95,
    checks: [
      { id: "https", status: "pass", evidence: "" },
      { id: "csp", status: "warn", evidence: "" },
    ],
  };
  const res = evaluate(report, { minScore: 75, failOnCritical: true });
  assert.equal(res.passed, true);
  assert.equal(res.warningCount, 1);
  assert.equal(res.criticalCount, 0);
});

test("pillar breakdown percentages", async () => {
  const r = await live("live-url-kansoship.json");
  const p = pillarBreakdown(r.checks);
  assert.equal(p.japan.score, 0);
  assert.equal(p.japan.fail, 3);
  assert.equal(p.security.score, 92); // 8+6+8+10 pass + 6/2 warn = 35 / 38
});

test("reads action inputs with defaults", () => {
  const c = readConfig({ INPUT_URL: "https://preview.example.com" }, []);
  assert.equal(c.target, "https://preview.example.com");
  assert.equal(c.minScore, 75);
  assert.equal(c.failOnCritical, true);
  assert.equal(c.commentOnPr, true);
  assert.equal(c.apiBase, "https://kansoship.com");
});

test("hyphen and underscore input env names both work; CLI flags override", () => {
  const c = readConfig(
    {
      INPUT_URL: "example.com",
      "INPUT_MIN-SCORE": "80",
      INPUT_FAIL_ON_CRITICAL: "false",
      "INPUT_GITHUB-TOKEN": "t",
    },
    ["--min-score=50"],
  );
  assert.equal(c.target, "https://example.com");
  assert.equal(c.minScore, 50);
  assert.equal(c.failOnCritical, false);
  assert.equal(c.githubToken, "t");
});

test("falls back to repo when url is empty", () => {
  const c = readConfig(
    { INPUT_URL: "", INPUT_REPO: "octocat/Hello-World" },
    [],
  );
  assert.equal(c.target, "https://github.com/octocat/Hello-World");
  assert.equal(c.targetSource, "repo");
  const d = readConfig({ GITHUB_REPOSITORY: "acme/app" }, []);
  assert.equal(d.target, "https://github.com/acme/app");
});

test("invalid inputs throw InputError", () => {
  assert.throws(() => readConfig({}, []), InputError);
  assert.throws(
    () =>
      readConfig({ INPUT_URL: "https://a.com", "INPUT_MIN-SCORE": "101" }, []),
    InputError,
  );
  assert.throws(
    () =>
      readConfig({ INPUT_URL: "https://a.com", "INPUT_MIN-SCORE": "abc" }, []),
    InputError,
  );
  assert.throws(
    () =>
      readConfig(
        { INPUT_URL: "https://a.com", "INPUT_COMMENT-ON-PR": "maybe" },
        [],
      ),
    InputError,
  );
  assert.throws(
    () =>
      readConfig(
        { INPUT_URL: "https://a.com", "INPUT_API-BASE": "http://evil.example" },
        [],
      ),
    /https/,
  );
  assert.equal(normalizeTarget("github.com/o/r"), "https://github.com/o/r");
});

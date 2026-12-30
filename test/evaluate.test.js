import test from "node:test";
import assert from "node:assert/strict";
import { evaluate, takePillars } from "../src/evaluate.js";
import { parseScanResponse } from "../src/api.js";
import { readConfig, normalizeTarget, InputError } from "../src/inputs.js";
import { fixture } from "./helpers.js";

async function live(name) {
  return parseScanResponse(await fixture(name));
}

test("uses the API score, grade, and pillars without recomputing them", async () => {
  const report = await live("live-url-example.json");
  report.score = 12;
  report.grade = "C";
  report.pillars = {
    security: { score: 1, pass: 9, warn: 8, fail: 7 },
    billing: { score: 2, pass: 0, warn: 0, fail: 0 },
    launch: { score: 3, pass: 0, warn: 0, fail: 0 },
    japan: { score: 4, pass: 0, warn: 0, fail: 0 },
  };
  const res = evaluate(report, { minScore: 0, failOnCritical: false });
  assert.equal(res.score, 12);
  assert.equal(res.grade, "C");
  assert.equal(res.pillars.security.score, 1);
  assert.equal(res.pillars.security.pass, 9);
  assert.equal(res.pillars.japan.score, 4);
});

test("default gate fails example.com live result (score below min-score and critical checks)", async () => {
  const report = await live("live-url-example.json");
  const res = evaluate(report);
  assert.equal(res.passed, false);
  assert.equal(res.score, 42);
  assert.equal(res.grade, "F");
  assert.ok(res.criticalCount > 0);
  assert.equal(res.reasons.length, 2);
});

test("min-score and fail-on-critical are independent gates", async () => {
  const r = await live("live-url-example.json");
  assert.equal(
    evaluate(r, { minScore: 40, failOnCritical: false }).passed,
    true,
  );
  assert.equal(
    evaluate(r, { minScore: 40, failOnCritical: true }).passed,
    false,
  );
  assert.equal(
    evaluate(r, { minScore: 43, failOnCritical: false }).passed,
    false,
  );
  assert.equal(
    evaluate(r, { minScore: 42, failOnCritical: false }).passed,
    true,
    "score equal to min-score passes",
  );
});

test("a report with no failures passes when score meets threshold", () => {
  const report = {
    score: 95,
    grade: "A",
    checks: [
      { id: "https", status: "pass", evidence: "" },
      { id: "csp", status: "warn", evidence: "" },
    ],
    pillars: {
      security: { score: 90, pass: 1, warn: 1, fail: 0 },
    },
  };
  const res = evaluate(report, { minScore: 75, failOnCritical: true });
  assert.equal(res.passed, true);
  assert.equal(res.grade, "A");
  assert.equal(res.warningCount, 1);
  assert.equal(res.criticalCount, 0);
});

test("pillar breakdown comes from the API payload", async () => {
  const r = await live("live-url-example.json");
  const p = takePillars(r.pillars);
  assert.equal(p.japan.score, r.pillars.japan.score);
  assert.equal(p.japan.fail, r.pillars.japan.fail);
  assert.equal(p.security.score, r.pillars.security.score);
  assert.equal(evaluate(r).pillars.launch.score, r.pillars.launch.score);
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

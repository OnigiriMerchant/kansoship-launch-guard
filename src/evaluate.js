import { PILLARS } from "./catalog.js";

function emptyPillars() {
  const out = {};
  for (const p of PILLARS) out[p] = { score: 0, pass: 0, warn: 0, fail: 0 };
  return out;
}

/** Pass through category scores from the API; fill missing pillars with zeros. */
export function takePillars(raw) {
  const out = emptyPillars();
  if (!raw || typeof raw !== "object") return out;
  for (const p of PILLARS) {
    const src = raw[p];
    if (!src || typeof src !== "object") continue;
    const score = Number(src.score);
    out[p] = {
      score: Number.isFinite(score) ? score : 0,
      pass: Number.isFinite(Number(src.pass)) ? Number(src.pass) : 0,
      warn: Number.isFinite(Number(src.warn)) ? Number(src.warn) : 0,
      fail: Number.isFinite(Number(src.fail)) ? Number(src.fail) : 0,
    };
  }
  return out;
}

export function evaluate(
  report,
  { minScore = 75, failOnCritical = true } = {},
) {
  const critical = report.checks.filter((c) => c.status === "fail");
  const warnings = report.checks.filter((c) => c.status === "warn");
  const passedChecks = report.checks.filter((c) => c.status === "pass");
  const reasons = [];
  if (report.score < minScore)
    reasons.push(`Score ${report.score} is below min-score ${minScore}.`);
  if (failOnCritical && critical.length > 0) {
    reasons.push(
      `${critical.length} critical (failed) check${critical.length === 1 ? "" : "s"}: ${critical.map((c) => c.id).join(", ")}.`,
    );
  }
  return {
    score: report.score,
    grade: report.grade,
    passed: reasons.length === 0,
    criticalCount: critical.length,
    warningCount: warnings.length,
    passCount: passedChecks.length,
    critical,
    warnings,
    reasons,
    pillars: takePillars(report.pillars),
  };
}

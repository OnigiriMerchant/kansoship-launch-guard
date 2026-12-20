import { CHECKS, PILLARS } from "./catalog.js";

/** The API returns a 0-100 score but no letter grade; the grade is derived here. */
export function gradeFor(score) {
  if (score >= 90) return "A";
  if (score >= 80) return "B";
  if (score >= 70) return "C";
  if (score >= 60) return "D";
  return "F";
}

export function pillarBreakdown(checks) {
  const out = {};
  for (const p of PILLARS)
    out[p] = { earned: 0, possible: 0, pass: 0, warn: 0, fail: 0, score: 0 };
  for (const c of checks) {
    const meta = CHECKS[c.id];
    if (!meta) continue;
    const b = out[meta.pillar];
    b.possible += meta.weight;
    if (c.status === "pass") b.earned += meta.weight;
    else if (c.status === "warn") b.earned += meta.weight / 2;
    b[c.status] += 1;
  }
  for (const p of PILLARS) {
    const b = out[p];
    b.score = b.possible ? Math.round((b.earned / b.possible) * 100) : 0;
  }
  return out;
}

/** Recomputes the score from checks using the site's weighting (for sanity display only). */
export function recomputeScore(checks) {
  let s = 0;
  for (const c of checks) {
    const meta = CHECKS[c.id];
    if (!meta) continue;
    if (c.status === "pass") s += meta.weight;
    else if (c.status === "warn") s += meta.weight / 2;
  }
  return s;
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
    grade: gradeFor(report.score),
    passed: reasons.length === 0,
    criticalCount: critical.length,
    warningCount: warnings.length,
    passCount: passedChecks.length,
    critical,
    warnings,
    reasons,
    pillars: pillarBreakdown(report.checks),
  };
}

import { CHECKS, PILLARS, TITLES } from "./catalog.js";

export const COMMENT_MARKER = "<!-- kansoship-launch-guard -->";

const ICON = { pass: "✅", warn: "⚠️", fail: "❌" };

export function badgeColor(grade, passed) {
  if (!passed) return grade === "F" ? "red" : "orange";
  return grade === "A" ? "brightgreen" : "green";
}

export function shieldsUrl(score, grade, passed) {
  const label = encodeURIComponent("launch guard");
  const msg = encodeURIComponent(`${score}/100 ${grade}${passed ? "" : " ✗"}`);
  return `https://img.shields.io/badge/${label}-${msg}-${badgeColor(grade, passed)}`;
}

const trimBase = (apiBase) =>
  String(apiBase || "https://kansoship.com").replace(/\/+$/, "");

/** Dynamic scorecard page for a share token: `${apiBase}/r/<token>`. */
export function scorecardUrl(share, apiBase = "https://kansoship.com") {
  return `${trimBase(apiBase)}/r/${encodeURIComponent(share)}`;
}

/** Live KansoShip SVG score badge for a share token: `${apiBase}/api/badge?r=<token>`. */
export function liveBadgeUrl(share, apiBase = "https://kansoship.com") {
  return `${trimBase(apiBase)}/api/badge?r=${encodeURIComponent(share)}`;
}

/**
 * Badge Markdown for the summary / PR comment.
 * With a share token: the live KansoShip SVG badge, linked to the /r/<token> scorecard.
 * Without one: the static shields.io badge (not linked), as in v1.0.0.
 */
export function badgeMarkdown(report, result, apiBase = "https://kansoship.com") {
  const share = typeof report?.share === "string" ? report.share : "";
  if (share) {
    const reportUrl = report.reportUrl || scorecardUrl(share, apiBase);
    return `[![KansoShip Launch Readiness](${liveBadgeUrl(share, apiBase)})](${reportUrl})`;
  }
  return `![score](${shieldsUrl(result.score, result.grade, result.passed)})`;
}

/** Badge URL exposed as the `badge-url` output (live SVG when shared, shields.io otherwise). */
export function badgeUrlFor(report, result, apiBase = "https://kansoship.com") {
  const share = typeof report?.share === "string" ? report.share : "";
  return share
    ? liveBadgeUrl(share, apiBase)
    : shieldsUrl(result.score, result.grade, result.passed);
}

export function escapeCell(text) {
  return String(text ?? "")
    .replace(/\r?\n/g, " ")
    .replace(/\|/g, "\\|")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .trim();
}

function checkTitle(id, lang) {
  return TITLES[lang]?.checks[id] ?? TITLES.en.checks[id] ?? id;
}

function fmtDate(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso || "";
  return d
    .toISOString()
    .replace("T", " ")
    .replace(/\.\d+Z$/, " UTC");
}

export function buildSummaryMarkdown(report, result, opts = {}) {
  const {
    apiBase = "https://kansoship.com",
    minScore = 75,
    failOnCritical = true,
    language = "en",
  } = opts;
  const lang = language === "ja" ? "ja" : "en";
  const L = TITLES[lang];
  const verdict = result.passed ? "✅ Passed" : "❌ Failed";
  const lines = [];
  lines.push("## 🛡️ KansoShip Launch Guard");
  lines.push("");
  lines.push(badgeMarkdown(report, result, apiBase));
  lines.push("");
  lines.push(
    `**${verdict}** · Score **${result.score}/100** (grade **${result.grade}**) · Target: ${report.target || "(unknown)"}`,
  );
  lines.push("");
  lines.push(
    `Gate: min-score ` +
      "`" +
      minScore +
      "`" +
      `, fail-on-critical ` +
      "`" +
      String(failOnCritical) +
      "`" +
      ` · ✅ ${result.passCount} passed · ⚠️ ${result.warningCount} warnings · ❌ ${result.criticalCount} critical`,
  );
  if (report.scannedAt)
    lines.push(
      `Scanned ${fmtDate(report.scannedAt)} · target type: ${report.kind}`,
    );
  if (report.githubRateLimited) lines.push("");
  if (report.githubRateLimited)
    lines.push(
      "> ⚠️ GitHub rate-limited this unauthenticated scan; results may be partial.",
    );
  lines.push("");

  if (!result.passed) {
    lines.push("**Why it failed**");
    for (const r of result.reasons) lines.push(`- ${r}`);
    lines.push("");
  }

  lines.push("### Category breakdown");
  lines.push("");
  lines.push("| Category | Score | ✅ | ⚠️ | ❌ |");
  lines.push("|---|---:|---:|---:|---:|");
  for (const p of PILLARS) {
    const b = result.pillars[p];
    const name =
      lang === "ja"
        ? `${L.pillars[p]} / ${TITLES.en.pillars[p]}`
        : L.pillars[p];
    lines.push(`| ${name} | ${b.score}% | ${b.pass} | ${b.warn} | ${b.fail} |`);
  }
  lines.push("");

  const issues = report.checks.filter((c) => c.status !== "pass");
  const order = { fail: 0, warn: 1 };
  issues.sort((a, b) => order[a.status] - order[b.status]);
  if (issues.length) {
    lines.push(
      `### Findings (${result.criticalCount} critical, ${result.warningCount} warnings)`,
    );
    lines.push("");
    lines.push("| | Check | Category | Evidence |");
    lines.push("|---|---|---|---|");
    for (const c of issues) {
      const pillar = CHECKS[c.id]?.pillar;
      const cat = pillar ? TITLES.en.pillars[pillar] : "Other";
      const title =
        lang === "ja" && TITLES.ja.checks[c.id]
          ? `${TITLES.en.checks[c.id]} / ${TITLES.ja.checks[c.id]}`
          : checkTitle(c.id, "en");
      const sev = c.status === "fail" ? "❌ Critical" : "⚠️ Warning";
      lines.push(
        `| ${ICON[c.status]} | ${escapeCell(title)} (${c.status === "fail" ? "critical" : "warning"}) | ${cat} | ${escapeCell(c.evidence)} |`,
      );
    }
    lines.push("");
  } else {
    lines.push("### Findings");
    lines.push("");
    lines.push(`All ${report.checks.length} checks passed. 🎉`);
    lines.push("");
  }

  const tokushoho = report.checks.find((c) => c.id === "tokushoho");
  if (tokushoho && tokushoho.status !== "pass") {
    lines.push(
      "> 🇯🇵 **Japan check:** No Tokushoho (特定商取引法) disclosure was detected. If you sell to customers in Japan, link the disclosure from your footer and checkout.",
    );
    lines.push("");
  }

  lines.push(
    `📄 [Open the full shareable report on KansoShip](${report.reportUrl})`,
  );
  lines.push("");
  lines.push(
    `Scanned by [KansoShip](${apiBase}) — free 16-point launch-readiness scans. Pro (continuous deploy checks, private repos, automated fix PRs) and the Automated Launch Pack (EN/JP launch + Tokushoho kit) are in early access.`,
  );
  lines.push("");
  return lines.join("\n");
}

export function buildCommentBody(report, result, opts = {}) {
  return `${COMMENT_MARKER}\n${buildSummaryMarkdown(report, result, opts)}`;
}

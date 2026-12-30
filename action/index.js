// KansoShip Launch Guard v1.2.1 — generated from src/ by `npm run build`. Do not edit by hand.
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/main.js
var main_exports = {};
__export(main_exports, {
  logError: () => logError,
  logInfo: () => logInfo,
  logWarning: () => logWarning,
  main: () => main,
  run: () => run,
  setOutputs: () => setOutputs,
  writeStepSummary: () => writeStepSummary
});
module.exports = __toCommonJS(main_exports);
var import_promises2 = require("node:fs/promises");

// src/catalog.js
var PILLARS = ["security", "billing", "launch", "japan"];
var CHECKS = {
  https: { pillar: "security" },
  hsts: { pillar: "security" },
  csp: { pillar: "security" },
  browserHeaders: { pillar: "security" },
  secrets: { pillar: "security" },
  stripe: { pillar: "billing" },
  dataAccess: { pillar: "billing" },
  apiHygiene: { pillar: "billing" },
  titleMeta: { pillar: "launch" },
  openGraph: { pillar: "launch" },
  crawlFiles: { pillar: "launch" },
  faviconViewport: { pillar: "launch" },
  privacy: { pillar: "japan" },
  terms: { pillar: "japan" },
  refund: { pillar: "japan" },
  tokushoho: { pillar: "japan" }
};
var TITLES = {
  en: {
    pillars: {
      security: "Security & Secrets",
      billing: "Billing & Auth Hygiene",
      launch: "Launch & SEO Readiness",
      japan: "Japan Market / Legal"
    },
    checks: {
      https: "HTTPS everywhere",
      hsts: "HSTS",
      csp: "Content Security Policy",
      browserHeaders: "Browser isolation headers",
      secrets: "Secrets stay off the client",
      stripe: "Billing webhook and checkout hygiene",
      dataAccess: "Data access controls",
      apiHygiene: "API auth and error hygiene",
      titleMeta: "Title and meta description",
      openGraph: "Open Graph tags",
      crawlFiles: "robots.txt and sitemap",
      faviconViewport: "Favicon and mobile viewport",
      privacy: "Privacy policy",
      terms: "Terms of service",
      refund: "Refund policy",
      tokushoho: "Tokushoho / \u7279\u5B9A\u5546\u53D6\u5F15\u6CD5"
    }
  },
  ja: {
    pillars: {
      security: "\u30BB\u30AD\u30E5\u30EA\u30C6\u30A3\u3068\u79D8\u5BC6\u60C5\u5831",
      billing: "\u8AB2\u91D1\u3068\u8A8D\u8A3C\u306E\u885B\u751F",
      launch: "\u516C\u958B\u3068 SEO \u306E\u6E96\u5099",
      japan: "\u65E5\u672C\u5E02\u5834\u3068\u6CD5\u52D9"
    },
    checks: {
      https: "HTTPS \u306E\u5FB9\u5E95",
      hsts: "HSTS",
      csp: "Content Security Policy",
      browserHeaders: "\u30D6\u30E9\u30A6\u30B6\u5206\u96E2\u30D8\u30C3\u30C0\u30FC",
      secrets: "\u79D8\u5BC6\u60C5\u5831\u3092\u30AF\u30E9\u30A4\u30A2\u30F3\u30C8\u306B\u51FA\u3055\u306A\u3044",
      stripe: "\u8AB2\u91D1 webhook \u3068\u30C1\u30A7\u30C3\u30AF\u30A2\u30A6\u30C8",
      dataAccess: "\u30C7\u30FC\u30BF\u30A2\u30AF\u30BB\u30B9\u5236\u5FA1",
      apiHygiene: "API \u306E\u8A8D\u8A3C\u3068\u30A8\u30E9\u30FC\u51E6\u7406",
      titleMeta: "title \u3068 meta description",
      openGraph: "Open Graph \u30BF\u30B0",
      crawlFiles: "robots.txt \u3068 sitemap",
      faviconViewport: "favicon \u3068 viewport",
      privacy: "\u30D7\u30E9\u30A4\u30D0\u30B7\u30FC\u30DD\u30EA\u30B7\u30FC",
      terms: "\u5229\u7528\u898F\u7D04",
      refund: "\u8FD4\u91D1\u30DD\u30EA\u30B7\u30FC",
      tokushoho: "\u7279\u5B9A\u5546\u53D6\u5F15\u6CD5\u306B\u57FA\u3065\u304F\u8868\u8A18"
    }
  }
};
var API_ERRORS = {
  invalid_url: "Enter a public http(s) URL or a GitHub repository URL.",
  blocked_target: "That target is blocked. Private, local, and metadata addresses cannot be scanned.",
  fetch_failed: "The target could not be fetched. Check that it is public and try again.",
  github_not_found: "That GitHub repository was not found or is not public.",
  github_private: "Private repositories need Pro. KansoShip scans public repos only.",
  github_rate_limited: "GitHub rate-limited unauthenticated requests. Retry later.",
  payload_too_large: "The request is too large.",
  rate_limited: "Too many scans from this network. Wait a few minutes and try again.",
  bad_request: "The scan request was not valid."
};

// src/api.js
var ScanError = class extends Error {
  constructor(message, { code = "scan_failed", status = 0, retryable = false } = {}) {
    super(message);
    this.code = code;
    this.status = status;
    this.retryable = retryable;
  }
};
var sleep = (ms) => new Promise((r) => setTimeout(r, ms));
var VERSION = "1.2.1";
async function scanTarget(target, opts = {}) {
  const {
    apiBase = "https://kansoship.com",
    timeoutMs = 6e4,
    retries = 2,
    fetchImpl = globalThis.fetch,
    sleepImpl = sleep,
    log = () => {
    }
  } = opts;
  const endpoint = `${apiBase.replace(/\/$/, "")}/api/scan`;
  let lastError;
  for (let attempt = 0; attempt <= retries; attempt++) {
    if (attempt > 0) {
      const delay = Math.min(2e3 * 2 ** (attempt - 1), 15e3);
      log(
        `Retrying KansoShip scan (attempt ${attempt + 1}/${retries + 1}) in ${delay / 1e3}s: ${lastError.message}`
      );
      await sleepImpl(delay);
    }
    try {
      const res = await fetchImpl(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          "User-Agent": `kansoship-launch-guard/${VERSION} (+https://kansoship.com)`
        },
        body: JSON.stringify({ url: target }),
        signal: AbortSignal.timeout(timeoutMs)
      });
      const text = await res.text();
      let json = null;
      try {
        json = JSON.parse(text);
      } catch {
        json = null;
      }
      if (res.ok) {
        if (!json)
          throw new ScanError(
            "KansoShip returned a non-JSON success response.",
            { code: "bad_response", status: res.status }
          );
        return parseScanResponse(json, apiBase);
      }
      const code = json && typeof json.error === "string" ? json.error : "";
      if (res.status >= 500 || res.status === 429 || res.status === 408) {
        const hint = res.status >= 500 && /github\.com/i.test(target) ? " Large GitHub repositories can exceed the scan time limit behind Cloudflare; try scanning the deployed site URL instead." : "";
        lastError = new ScanError(
          `KansoShip API responded HTTP ${res.status}${code ? ` (${code})` : ""}.${hint}`,
          {
            code: code || `http_${res.status}`,
            status: res.status,
            retryable: true
          }
        );
        continue;
      }
      const explain = API_ERRORS[code] || `HTTP ${res.status}`;
      throw new ScanError(
        `KansoShip scan failed: ${explain}${code ? ` [${code}]` : ""}`,
        {
          code: code || `http_${res.status}`,
          status: res.status
        }
      );
    } catch (err) {
      if (err instanceof ScanError) {
        if (!err.retryable) throw err;
        lastError = err;
        continue;
      }
      const timedOut = err && (err.name === "TimeoutError" || err.name === "AbortError");
      lastError = new ScanError(
        timedOut ? `KansoShip scan timed out after ${Math.round(timeoutMs / 1e3)}s.` : `Network error contacting KansoShip: ${err?.cause?.code || err?.message || err}`,
        { code: timedOut ? "timeout" : "network_error", retryable: true }
      );
    }
  }
  throw lastError;
}
var STATUSES = /* @__PURE__ */ new Set(["pass", "warn", "fail"]);
var GRADES = /* @__PURE__ */ new Set(["A", "B", "C", "D", "F"]);
function pick(report, json, key) {
  if (report && report[key] !== void 0 && report[key] !== null) return report[key];
  return json ? json[key] : void 0;
}
function parsePillars(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    throw new ScanError('Unexpected KansoShip response: missing "pillars".', {
      code: "bad_response"
    });
  }
  const out = {};
  for (const p of PILLARS) {
    const src = raw[p] && typeof raw[p] === "object" ? raw[p] : {};
    const score = Number(src.score);
    out[p] = {
      score: Number.isFinite(score) ? score : 0,
      pass: Number.isFinite(Number(src.pass)) ? Number(src.pass) : 0,
      warn: Number.isFinite(Number(src.warn)) ? Number(src.warn) : 0,
      fail: Number.isFinite(Number(src.fail)) ? Number(src.fail) : 0
    };
  }
  return out;
}
function parseScanResponse(json, apiBase = "https://kansoship.com") {
  const report = json && json.report;
  if (!report || typeof report !== "object") {
    throw new ScanError('Unexpected KansoShip response: missing "report".', {
      code: "bad_response"
    });
  }
  const score = Number(pick(report, json, "score"));
  if (!Number.isFinite(score) || score < 0 || score > 100) {
    throw new ScanError(
      'Unexpected KansoShip response: "score" is not a 0-100 number.',
      { code: "bad_response" }
    );
  }
  const gradeRaw = pick(report, json, "grade");
  const grade = typeof gradeRaw === "string" ? gradeRaw.trim().toUpperCase() : "";
  if (!GRADES.has(grade)) {
    throw new ScanError('Unexpected KansoShip response: missing letter "grade".', {
      code: "bad_response"
    });
  }
  const pillars = parsePillars(pick(report, json, "pillars"));
  const checksRaw = Array.isArray(report.checks) ? report.checks : Array.isArray(json.checks) ? json.checks : null;
  if (!Array.isArray(checksRaw)) {
    throw new ScanError(
      'Unexpected KansoShip response: "checks" is not an array.',
      { code: "bad_response" }
    );
  }
  const checks = checksRaw.filter((c) => c && typeof c.id === "string").map((c) => {
    const row = {
      id: c.id,
      status: STATUSES.has(c.status) ? c.status : "warn",
      evidence: typeof c.evidence === "string" ? c.evidence : ""
    };
    if (typeof c.detail === "string" && c.detail) row.detail = c.detail;
    return row;
  });
  const share = typeof json.share === "string" && json.share ? json.share : "";
  const reportUrl = share ? `${apiBase.replace(/\/$/, "")}/r/${encodeURIComponent(share)}` : apiBase;
  return {
    version: report.version,
    kind: typeof report.kind === "string" ? report.kind : "url",
    target: typeof report.target === "string" ? report.target : "",
    scannedAt: typeof report.scannedAt === "string" ? report.scannedAt : "",
    githubRateLimited: Boolean(report.githubRateLimited),
    score,
    grade,
    pillars,
    checks,
    share,
    reportUrl
  };
}

// src/evaluate.js
function emptyPillars() {
  const out = {};
  for (const p of PILLARS) out[p] = { score: 0, pass: 0, warn: 0, fail: 0 };
  return out;
}
function takePillars(raw) {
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
      fail: Number.isFinite(Number(src.fail)) ? Number(src.fail) : 0
    };
  }
  return out;
}
function evaluate(report, { minScore = 75, failOnCritical = true } = {}) {
  const critical = report.checks.filter((c) => c.status === "fail");
  const warnings = report.checks.filter((c) => c.status === "warn");
  const passedChecks = report.checks.filter((c) => c.status === "pass");
  const reasons = [];
  if (report.score < minScore)
    reasons.push(`Score ${report.score} is below min-score ${minScore}.`);
  if (failOnCritical && critical.length > 0) {
    reasons.push(
      `${critical.length} critical (failed) check${critical.length === 1 ? "" : "s"}: ${critical.map((c) => c.id).join(", ")}.`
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
    pillars: takePillars(report.pillars)
  };
}

// src/summary.js
var COMMENT_MARKER = "<!-- kansoship-launch-guard -->";
var ICON = { pass: "\u2705", warn: "\u26A0\uFE0F", fail: "\u274C" };
function badgeColor(grade, passed) {
  if (!passed) return grade === "F" ? "red" : "orange";
  return grade === "A" ? "brightgreen" : "green";
}
function shieldsUrl(score, grade, passed) {
  const label = encodeURIComponent("launch guard");
  const msg = encodeURIComponent(`${score}/100 ${grade}${passed ? "" : " \u2717"}`);
  return `https://img.shields.io/badge/${label}-${msg}-${badgeColor(grade, passed)}`;
}
var trimBase = (apiBase) => String(apiBase || "https://kansoship.com").replace(/\/+$/, "");
function scorecardUrl(share, apiBase = "https://kansoship.com") {
  return `${trimBase(apiBase)}/r/${encodeURIComponent(share)}`;
}
function liveBadgeUrl(share, apiBase = "https://kansoship.com") {
  return `${trimBase(apiBase)}/api/badge?r=${encodeURIComponent(share)}`;
}
function badgeMarkdown(report, result, apiBase = "https://kansoship.com") {
  const share = typeof report?.share === "string" ? report.share : "";
  if (share) {
    const reportUrl = report.reportUrl || scorecardUrl(share, apiBase);
    return `[![KansoShip Launch Readiness](${liveBadgeUrl(share, apiBase)})](${reportUrl})`;
  }
  return `![score](${shieldsUrl(result.score, result.grade, result.passed)})`;
}
function badgeUrlFor(report, result, apiBase = "https://kansoship.com") {
  const share = typeof report?.share === "string" ? report.share : "";
  return share ? liveBadgeUrl(share, apiBase) : shieldsUrl(result.score, result.grade, result.passed);
}
function escapeCell(text) {
  return String(text ?? "").replace(/\r?\n/g, " ").replace(/\|/g, "\\|").replace(/</g, "&lt;").replace(/>/g, "&gt;").trim();
}
function checkTitle(id, lang) {
  return TITLES[lang]?.checks[id] ?? TITLES.en.checks[id] ?? id;
}
function fmtDate(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso || "";
  return d.toISOString().replace("T", " ").replace(/\.\d+Z$/, " UTC");
}
function buildSummaryMarkdown(report, result, opts = {}) {
  const {
    apiBase = "https://kansoship.com",
    minScore = 75,
    failOnCritical = true,
    language = "en"
  } = opts;
  const lang = language === "ja" ? "ja" : "en";
  const L = TITLES[lang];
  const verdict = result.passed ? "\u2705 Passed" : "\u274C Failed";
  const lines = [];
  lines.push("## \u{1F6E1}\uFE0F KansoShip Launch Guard");
  lines.push("");
  lines.push(badgeMarkdown(report, result, apiBase));
  lines.push("");
  lines.push(
    `**${verdict}** \xB7 Score **${result.score}/100** (grade **${result.grade}**) \xB7 Target: ${report.target || "(unknown)"}`
  );
  lines.push("");
  lines.push(
    `Gate: min-score \`` + minScore + `\`, fail-on-critical \`` + String(failOnCritical) + `\` \xB7 \u2705 ${result.passCount} passed \xB7 \u26A0\uFE0F ${result.warningCount} warnings \xB7 \u274C ${result.criticalCount} critical`
  );
  if (report.scannedAt)
    lines.push(
      `Scanned ${fmtDate(report.scannedAt)} \xB7 target type: ${report.kind}`
    );
  if (report.githubRateLimited) lines.push("");
  if (report.githubRateLimited)
    lines.push(
      "> \u26A0\uFE0F GitHub rate-limited this unauthenticated scan; results may be partial."
    );
  lines.push("");
  if (!result.passed) {
    lines.push("**Why it failed**");
    for (const r of result.reasons) lines.push(`- ${r}`);
    lines.push("");
  }
  lines.push("### Category breakdown");
  lines.push("");
  lines.push("| Category | Score | \u2705 | \u26A0\uFE0F | \u274C |");
  lines.push("|---|---:|---:|---:|---:|");
  for (const p of PILLARS) {
    const b = result.pillars[p];
    const name = lang === "ja" ? `${L.pillars[p]} / ${TITLES.en.pillars[p]}` : L.pillars[p];
    lines.push(`| ${name} | ${b.score}% | ${b.pass} | ${b.warn} | ${b.fail} |`);
  }
  lines.push("");
  const issues = report.checks.filter((c) => c.status !== "pass");
  const order = { fail: 0, warn: 1 };
  issues.sort((a, b) => order[a.status] - order[b.status]);
  if (issues.length) {
    lines.push(
      `### Findings (${result.criticalCount} critical, ${result.warningCount} warnings)`
    );
    lines.push("");
    lines.push("| | Check | Category | Evidence |");
    lines.push("|---|---|---|---|");
    for (const c of issues) {
      const pillar = CHECKS[c.id]?.pillar;
      const cat = pillar ? TITLES.en.pillars[pillar] : "Other";
      const title = lang === "ja" && TITLES.ja.checks[c.id] ? `${TITLES.en.checks[c.id]} / ${TITLES.ja.checks[c.id]}` : checkTitle(c.id, "en");
      const sev = c.status === "fail" ? "\u274C Critical" : "\u26A0\uFE0F Warning";
      lines.push(
        `| ${ICON[c.status]} | ${escapeCell(title)} (${c.status === "fail" ? "critical" : "warning"}) | ${cat} | ${escapeCell(c.evidence)} |`
      );
    }
    lines.push("");
  } else {
    lines.push("### Findings");
    lines.push("");
    lines.push(`All ${report.checks.length} checks passed. \u{1F389}`);
    lines.push("");
  }
  const tokushoho = report.checks.find((c) => c.id === "tokushoho");
  if (tokushoho && tokushoho.status !== "pass") {
    lines.push(
      "> \u{1F1EF}\u{1F1F5} **Japan check:** No Tokushoho (\u7279\u5B9A\u5546\u53D6\u5F15\u6CD5) disclosure was detected. If you sell to customers in Japan, link the disclosure from your footer and checkout."
    );
    lines.push("");
  }
  lines.push(
    `\u{1F4C4} [Open the full shareable report on KansoShip](${report.reportUrl})`
  );
  lines.push("");
  lines.push(
    `Scanned by [KansoShip](${apiBase}) \u2014 free 16-point launch-readiness scans. Pro (continuous deploy checks, private repos, automated fix PRs) and the Automated Launch Pack (EN/JP launch + Tokushoho kit) are in early access.`
  );
  lines.push("");
  return lines.join("\n");
}
function buildCommentBody(report, result, opts = {}) {
  return `${COMMENT_MARKER}
${buildSummaryMarkdown(report, result, opts)}`;
}

// src/inputs.js
var InputError = class extends Error {
};
function parseBool(value, name, fallback) {
  if (value === void 0 || value === null || String(value).trim() === "")
    return fallback;
  const v = String(value).trim().toLowerCase();
  if (["true", "1", "yes", "on"].includes(v)) return true;
  if (["false", "0", "no", "off"].includes(v)) return false;
  throw new InputError(
    `Input "${name}" must be true or false (got "${value}").`
  );
}
function parseScore(value, fallback = 75) {
  if (value === void 0 || value === null || String(value).trim() === "")
    return fallback;
  const n = Number(String(value).trim());
  if (!Number.isFinite(n) || n < 0 || n > 100) {
    throw new InputError(
      `Input "min-score" must be a number from 0 to 100 (got "${value}").`
    );
  }
  return n;
}
function normalizeTarget(raw) {
  const v = String(raw ?? "").trim();
  if (!v) return "";
  if (/^[\w.-]+\/[\w.-]+$/.test(v) && !v.includes("://"))
    return `https://github.com/${v}`;
  if (!/^https?:\/\//i.test(v)) return `https://${v}`;
  return v;
}
function normalizeApiBase(raw) {
  const v = String(raw ?? "").trim() || "https://kansoship.com";
  let u;
  try {
    u = new URL(v);
  } catch {
    throw new InputError(`Input "api-base" is not a valid URL (got "${v}").`);
  }
  if (u.protocol !== "https:" && !(u.protocol === "http:" && ["localhost", "127.0.0.1"].includes(u.hostname))) {
    throw new InputError('Input "api-base" must use https.');
  }
  return u.origin;
}
function readConfig(env = process.env, argv = []) {
  const flags = {};
  for (const arg of argv) {
    const m = /^--([a-z-]+)(?:=(.*))?$/.exec(arg);
    if (m) flags[m[1]] = m[2] ?? "true";
  }
  const get = (name) => {
    if (flags[name] !== void 0) return flags[name];
    const key = `INPUT_${name.replace(/ /g, "_").toUpperCase()}`;
    if (env[key] !== void 0) return env[key];
    return env[key.replace(/-/g, "_")];
  };
  let url = normalizeTarget(get("url"));
  const repoRaw = String(get("repo") ?? "").trim() || env.GITHUB_REPOSITORY || "";
  const repo = normalizeTarget(repoRaw);
  let targetSource = "url";
  if (!url && repo) {
    url = repo;
    targetSource = "repo";
  }
  if (!url)
    throw new InputError('No scan target: set the "url" input (or "repo").');
  const lang = String(get("language") ?? "en").trim().toLowerCase() === "ja" ? "ja" : "en";
  return {
    target: url,
    targetSource,
    repo,
    minScore: parseScore(get("min-score")),
    failOnCritical: parseBool(
      get("fail-on-critical"),
      "fail-on-critical",
      true
    ),
    commentOnPr: parseBool(get("comment-on-pr"), "comment-on-pr", true),
    apiBase: normalizeApiBase(get("api-base")),
    githubToken: String(get("github-token") ?? env.GITHUB_TOKEN ?? "").trim(),
    language: lang,
    timeoutMs: Number(get("timeout-seconds") ?? 60) * 1e3,
    retries: Number(get("retries") ?? 2)
  };
}

// src/github.js
var import_promises = require("node:fs/promises");
async function readEventContext(env = process.env) {
  const ctx = {
    eventName: env.GITHUB_EVENT_NAME || "",
    repository: env.GITHUB_REPOSITORY || "",
    apiUrl: (env.GITHUB_API_URL || "https://api.github.com").replace(/\/$/, ""),
    prNumber: null
  };
  if (env.GITHUB_EVENT_PATH) {
    try {
      const payload = JSON.parse(await (0, import_promises.readFile)(env.GITHUB_EVENT_PATH, "utf8"));
      const n = payload?.pull_request?.number ?? payload?.issue?.number ?? payload?.number;
      if (Number.isInteger(n)) ctx.prNumber = n;
      if (!ctx.repository && payload?.repository?.full_name)
        ctx.repository = payload.repository.full_name;
    } catch {
    }
  }
  return ctx;
}
async function ghRequest(fetchImpl, url, token, init = {}) {
  const res = await fetchImpl(url, {
    ...init,
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${token}`,
      "X-GitHub-Api-Version": "2022-11-28",
      "User-Agent": "kansoship-launch-guard",
      ...init.body ? { "Content-Type": "application/json" } : {}
    },
    signal: AbortSignal.timeout(3e4)
  });
  return res;
}
async function findExistingComment({
  fetchImpl,
  apiUrl,
  repository,
  prNumber,
  token
}) {
  for (let page = 1; page <= 20; page++) {
    const res = await ghRequest(
      fetchImpl,
      `${apiUrl}/repos/${repository}/issues/${prNumber}/comments?per_page=100&page=${page}`,
      token
    );
    if (!res.ok) {
      const text = await res.text();
      throw new Error(
        `Listing PR comments failed: HTTP ${res.status} ${text.slice(0, 200)}`
      );
    }
    const comments = await res.json();
    if (!Array.isArray(comments)) return null;
    const hit = comments.find(
      (c) => typeof c?.body === "string" && c.body.includes(COMMENT_MARKER)
    );
    if (hit) return hit;
    if (comments.length < 100) return null;
  }
  return null;
}
async function upsertPrComment({
  ctx,
  token,
  body,
  enabled = true,
  fetchImpl = globalThis.fetch,
  log = () => {
  }
}) {
  if (!enabled) return { action: "skipped", reason: "comment-on-pr is false" };
  if (!ctx.eventName.startsWith("pull_request"))
    return {
      action: "skipped",
      reason: `not a pull request event (${ctx.eventName || "none"})`
    };
  if (!ctx.prNumber)
    return {
      action: "skipped",
      reason: "pull request number not found in event payload"
    };
  if (!ctx.repository)
    return { action: "skipped", reason: "repository not known" };
  if (!token) return { action: "skipped", reason: "no github-token provided" };
  const existing = await findExistingComment({
    fetchImpl,
    apiUrl: ctx.apiUrl,
    repository: ctx.repository,
    prNumber: ctx.prNumber,
    token
  });
  if (existing) {
    const res2 = await ghRequest(
      fetchImpl,
      `${ctx.apiUrl}/repos/${ctx.repository}/issues/comments/${existing.id}`,
      token,
      {
        method: "PATCH",
        body: JSON.stringify({ body })
      }
    );
    if (!res2.ok)
      throw new Error(
        `Updating PR comment failed: HTTP ${res2.status} ${(await res2.text()).slice(0, 200)}`
      );
    const json2 = await res2.json().catch(() => ({}));
    log(`Updated existing KansoShip Launch Guard comment #${existing.id}.`);
    return { action: "updated", url: json2.html_url, id: existing.id };
  }
  const res = await ghRequest(
    fetchImpl,
    `${ctx.apiUrl}/repos/${ctx.repository}/issues/${ctx.prNumber}/comments`,
    token,
    {
      method: "POST",
      body: JSON.stringify({ body })
    }
  );
  if (!res.ok)
    throw new Error(
      `Creating PR comment failed: HTTP ${res.status} ${(await res.text()).slice(0, 200)}`
    );
  const json = await res.json().catch(() => ({}));
  log(`Created KansoShip Launch Guard comment #${json.id ?? "?"}.`);
  return { action: "created", url: json.html_url, id: json.id };
}

// src/main.js
var isActions = () => process.env.GITHUB_ACTIONS === "true";
function escapeCmd(s) {
  return String(s).replace(/%/g, "%25").replace(/\r/g, "%0D").replace(/\n/g, "%0A");
}
function logInfo(msg) {
  console.log(msg);
}
function logWarning(msg) {
  console.log(isActions() ? `::warning::${escapeCmd(msg)}` : `WARNING: ${msg}`);
}
function logError(msg) {
  console.log(isActions() ? `::error::${escapeCmd(msg)}` : `ERROR: ${msg}`);
}
async function setOutputs(outputs, env = process.env) {
  if (!env.GITHUB_OUTPUT) return;
  let text = "";
  for (const [k, v] of Object.entries(outputs)) {
    const value = String(v ?? "");
    if (value.includes("\n")) {
      let delim = "KANSO_EOF";
      while (value.includes(delim)) delim += "_X";
      text += `${k}<<${delim}
${value}
${delim}
`;
    } else {
      text += `${k}=${value}
`;
    }
  }
  await (0, import_promises2.appendFile)(env.GITHUB_OUTPUT, text, "utf8");
}
async function writeStepSummary(markdown, env = process.env) {
  if (!env.GITHUB_STEP_SUMMARY) return false;
  await (0, import_promises2.appendFile)(env.GITHUB_STEP_SUMMARY, markdown + "\n", "utf8");
  return true;
}
async function run(config, deps = {}) {
  const fetchImpl = deps.fetchImpl ?? globalThis.fetch;
  const env = deps.env ?? process.env;
  const report = await scanTarget(config.target, {
    apiBase: config.apiBase,
    timeoutMs: config.timeoutMs,
    retries: config.retries,
    fetchImpl,
    sleepImpl: deps.sleepImpl,
    log: logInfo
  });
  const result = evaluate(report, {
    minScore: config.minScore,
    failOnCritical: config.failOnCritical
  });
  const summaryOpts = {
    apiBase: config.apiBase,
    minScore: config.minScore,
    failOnCritical: config.failOnCritical,
    language: config.language
  };
  const markdown = buildSummaryMarkdown(report, result, summaryOpts);
  const outputs = {
    score: result.score,
    grade: result.grade,
    passed: String(result.passed),
    "critical-count": result.criticalCount,
    "report-url": report.reportUrl,
    "summary-markdown": markdown,
    // v1.1.0 additive outputs (existing outputs unchanged apart from report-url now using /r/<token>).
    share: report.share || "",
    "badge-url": badgeUrlFor(report, result, config.apiBase)
  };
  await setOutputs(outputs, env);
  const wroteSummary = await writeStepSummary(markdown, env);
  if (!wroteSummary) console.log("\n" + markdown);
  let comment = { action: "skipped", reason: "not attempted" };
  if (config.commentOnPr) {
    try {
      const ctx = deps.ctx ?? await readEventContext(env);
      comment = await upsertPrComment({
        ctx,
        token: config.githubToken,
        body: buildCommentBody(report, result, summaryOpts),
        enabled: true,
        fetchImpl,
        log: logInfo
      });
      if (comment.action === "skipped")
        logInfo(`PR comment skipped: ${comment.reason}.`);
    } catch (err) {
      comment = { action: "error", reason: err.message };
      logWarning(`Could not post PR comment: ${err.message}`);
    }
  }
  if (!result.passed) {
    for (const r of result.reasons) logError(`KansoShip Launch Guard: ${r}`);
  } else {
    logInfo(
      `KansoShip Launch Guard: passed with score ${result.score}/100 (grade ${result.grade}).`
    );
  }
  return {
    exitCode: result.passed ? 0 : 1,
    outputs,
    markdown,
    comment,
    result,
    report
  };
}
async function main(argv = process.argv.slice(2), env = process.env) {
  let config;
  try {
    config = readConfig(env, argv);
  } catch (err) {
    logError(
      err instanceof InputError ? err.message : String(err?.message ?? err)
    );
    return 2;
  }
  logInfo(
    `KansoShip Launch Guard: scanning ${config.target} via ${config.apiBase}/api/scan ...`
  );
  try {
    const { exitCode } = await run(config);
    return exitCode;
  } catch (err) {
    const code = err instanceof ScanError ? ` [${err.code}]` : "";
    logError(
      `KansoShip Launch Guard could not complete the scan${code}: ${err?.message ?? err}`
    );
    const md = [
      "## \u{1F6E1}\uFE0F KansoShip Launch Guard",
      "",
      `\u274C Scan could not be completed for \`${config.target}\`.`,
      "",
      `> ${String(err?.message ?? err).replace(/\n/g, " ")}`,
      "",
      `Try again, or run the scan manually at ${config.apiBase}.`,
      ""
    ].join("\n");
    await writeStepSummary(md, env).catch(() => {
    });
    await setOutputs(
      {
        score: "",
        grade: "",
        passed: "false",
        "critical-count": "",
        "report-url": "",
        "summary-markdown": md,
        share: "",
        "badge-url": ""
      },
      env
    ).catch(() => {
    });
    return 2;
  }
}
var invokedDirectly = Boolean(
  process.argv[1] && /[\\/]main\.js$/.test(process.argv[1])
);
if (invokedDirectly) {
  main().then(
    (code) => {
      process.exitCode = code;
    },
    (err) => {
      logError(String(err?.stack ?? err));
      process.exitCode = 2;
    }
  );
}
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  logError,
  logInfo,
  logWarning,
  main,
  run,
  setOutputs,
  writeStepSummary
});
main().then((code) => { process.exitCode = code; }, (err) => { console.error(err); process.exitCode = 2; });

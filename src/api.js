import { API_ERRORS, PILLARS } from "./catalog.js";

export class ScanError extends Error {
  constructor(
    message,
    { code = "scan_failed", status = 0, retryable = false } = {},
  ) {
    super(message);
    this.code = code;
    this.status = status;
    this.retryable = retryable;
  }
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export const VERSION = "1.2.1";

/**
 * Calls POST {apiBase}/api/scan with {"url": target} and returns the parsed report.
 */
export async function scanTarget(target, opts = {}) {
  const {
    apiBase = "https://kansoship.com",
    timeoutMs = 60000,
    retries = 2,
    fetchImpl = globalThis.fetch,
    sleepImpl = sleep,
    log = () => {},
  } = opts;

  const endpoint = `${apiBase.replace(/\/$/, "")}/api/scan`;
  let lastError;
  for (let attempt = 0; attempt <= retries; attempt++) {
    if (attempt > 0) {
      const delay = Math.min(2000 * 2 ** (attempt - 1), 15000);
      log(
        `Retrying KansoShip scan (attempt ${attempt + 1}/${retries + 1}) in ${delay / 1000}s: ${lastError.message}`,
      );
      await sleepImpl(delay);
    }
    try {
      const res = await fetchImpl(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          "User-Agent": `kansoship-launch-guard/${VERSION} (+https://kansoship.com)`,
        },
        body: JSON.stringify({ url: target }),
        signal: AbortSignal.timeout(timeoutMs),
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
            { code: "bad_response", status: res.status },
          );
        return parseScanResponse(json, apiBase);
      }

      const code = json && typeof json.error === "string" ? json.error : "";
      if (res.status >= 500 || res.status === 429 || res.status === 408) {
        const hint =
          res.status >= 500 && /github\.com/i.test(target)
            ? " Large GitHub repositories can exceed the scan time limit behind Cloudflare; try scanning the deployed site URL instead."
            : "";
        lastError = new ScanError(
          `KansoShip API responded HTTP ${res.status}${code ? ` (${code})` : ""}.${hint}`,
          {
            code: code || `http_${res.status}`,
            status: res.status,
            retryable: true,
          },
        );
        continue;
      }
      const explain = API_ERRORS[code] || `HTTP ${res.status}`;
      throw new ScanError(
        `KansoShip scan failed: ${explain}${code ? ` [${code}]` : ""}`,
        {
          code: code || `http_${res.status}`,
          status: res.status,
        },
      );
    } catch (err) {
      if (err instanceof ScanError) {
        if (!err.retryable) throw err;
        lastError = err;
        continue;
      }
      const timedOut =
        err && (err.name === "TimeoutError" || err.name === "AbortError");
      lastError = new ScanError(
        timedOut
          ? `KansoShip scan timed out after ${Math.round(timeoutMs / 1000)}s.`
          : `Network error contacting KansoShip: ${err?.cause?.code || err?.message || err}`,
        { code: timedOut ? "timeout" : "network_error", retryable: true },
      );
    }
  }
  throw lastError;
}

const STATUSES = new Set(["pass", "warn", "fail"]);
const GRADES = new Set(["A", "B", "C", "D", "F"]);

function pick(report, json, key) {
  if (report && report[key] !== undefined && report[key] !== null) return report[key];
  return json ? json[key] : undefined;
}

function parsePillars(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    throw new ScanError('Unexpected KansoShip response: missing "pillars".', {
      code: "bad_response",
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
      fail: Number.isFinite(Number(src.fail)) ? Number(src.fail) : 0,
    };
  }
  return out;
}

export function parseScanResponse(json, apiBase = "https://kansoship.com") {
  const report = json && json.report;
  if (!report || typeof report !== "object") {
    throw new ScanError('Unexpected KansoShip response: missing "report".', {
      code: "bad_response",
    });
  }
  const score = Number(pick(report, json, "score"));
  if (!Number.isFinite(score) || score < 0 || score > 100) {
    throw new ScanError(
      'Unexpected KansoShip response: "score" is not a 0-100 number.',
      { code: "bad_response" },
    );
  }
  const gradeRaw = pick(report, json, "grade");
  const grade =
    typeof gradeRaw === "string" ? gradeRaw.trim().toUpperCase() : "";
  if (!GRADES.has(grade)) {
    throw new ScanError('Unexpected KansoShip response: missing letter "grade".', {
      code: "bad_response",
    });
  }
  const pillars = parsePillars(pick(report, json, "pillars"));
  const checksRaw = Array.isArray(report.checks)
    ? report.checks
    : Array.isArray(json.checks)
      ? json.checks
      : null;
  if (!Array.isArray(checksRaw)) {
    throw new ScanError(
      'Unexpected KansoShip response: "checks" is not an array.',
      { code: "bad_response" },
    );
  }
  const checks = checksRaw
    .filter((c) => c && typeof c.id === "string")
    .map((c) => {
      const row = {
        id: c.id,
        status: STATUSES.has(c.status) ? c.status : "warn",
        evidence: typeof c.evidence === "string" ? c.evidence : "",
      };
      if (typeof c.detail === "string" && c.detail) row.detail = c.detail;
      return row;
    });
  const share = typeof json.share === "string" && json.share ? json.share : "";
  // v1.1.0: the dynamic scorecard lives at /r/<token> (legacy /?r=<token> 307-redirects there).
  const reportUrl = share
    ? `${apiBase.replace(/\/$/, "")}/r/${encodeURIComponent(share)}`
    : apiBase;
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
    reportUrl,
  };
}

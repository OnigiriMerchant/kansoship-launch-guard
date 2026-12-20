import { API_ERRORS } from "./catalog.js";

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

export const VERSION = "1.0.0";

/**
 * Calls the real KansoShip scan endpoint: POST {apiBase}/api/scan  body {"url": target}
 * Success: { report: { version, kind, target, scannedAt, checks[], score }, share }
 * Failure: { error: "<code>" } with 4xx.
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

export function parseScanResponse(json, apiBase = "https://kansoship.com") {
  const report = json && json.report;
  if (!report || typeof report !== "object") {
    throw new ScanError('Unexpected KansoShip response: missing "report".', {
      code: "bad_response",
    });
  }
  const score = Number(report.score);
  if (!Number.isFinite(score) || score < 0 || score > 100) {
    throw new ScanError(
      'Unexpected KansoShip response: "report.score" is not a 0-100 number.',
      { code: "bad_response" },
    );
  }
  if (!Array.isArray(report.checks)) {
    throw new ScanError(
      'Unexpected KansoShip response: "report.checks" is not an array.',
      { code: "bad_response" },
    );
  }
  const checks = report.checks
    .filter((c) => c && typeof c.id === "string")
    .map((c) => ({
      id: c.id,
      status: STATUSES.has(c.status) ? c.status : "warn",
      evidence: typeof c.evidence === "string" ? c.evidence : "",
    }));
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
    checks,
    share,
    reportUrl,
  };
}

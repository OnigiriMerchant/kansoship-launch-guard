export class InputError extends Error {}

export function parseBool(value, name, fallback) {
  if (value === undefined || value === null || String(value).trim() === "")
    return fallback;
  const v = String(value).trim().toLowerCase();
  if (["true", "1", "yes", "on"].includes(v)) return true;
  if (["false", "0", "no", "off"].includes(v)) return false;
  throw new InputError(
    `Input "${name}" must be true or false (got "${value}").`,
  );
}

export function parseScore(value, fallback = 75) {
  if (value === undefined || value === null || String(value).trim() === "")
    return fallback;
  const n = Number(String(value).trim());
  if (!Number.isFinite(n) || n < 0 || n > 100) {
    throw new InputError(
      `Input "min-score" must be a number from 0 to 100 (got "${value}").`,
    );
  }
  return n;
}

export function normalizeTarget(raw) {
  const v = String(raw ?? "").trim();
  if (!v) return "";
  // Allow "owner/repo" shorthand for GitHub repositories.
  if (/^[\w.-]+\/[\w.-]+$/.test(v) && !v.includes("://"))
    return `https://github.com/${v}`;
  if (!/^https?:\/\//i.test(v)) return `https://${v}`;
  return v;
}

export function normalizeApiBase(raw) {
  const v = String(raw ?? "").trim() || "https://kansoship.com";
  let u;
  try {
    u = new URL(v);
  } catch {
    throw new InputError(`Input "api-base" is not a valid URL (got "${v}").`);
  }
  if (
    u.protocol !== "https:" &&
    !(u.protocol === "http:" && ["localhost", "127.0.0.1"].includes(u.hostname))
  ) {
    throw new InputError('Input "api-base" must use https.');
  }
  return u.origin;
}

/**
 * Reads GitHub Action inputs from INPUT_* env vars (hyphens preserved, upper-cased),
 * with CLI flag overrides (--url=, --min-score=, ...).
 */
export function readConfig(env = process.env, argv = []) {
  const flags = {};
  for (const arg of argv) {
    const m = /^--([a-z-]+)(?:=(.*))?$/.exec(arg);
    if (m) flags[m[1]] = m[2] ?? "true";
  }
  const get = (name) => {
    if (flags[name] !== undefined) return flags[name];
    const key = `INPUT_${name.replace(/ /g, "_").toUpperCase()}`;
    if (env[key] !== undefined) return env[key];
    return env[key.replace(/-/g, "_")];
  };

  let url = normalizeTarget(get("url"));
  const repoRaw =
    String(get("repo") ?? "").trim() || env.GITHUB_REPOSITORY || "";
  const repo = normalizeTarget(repoRaw);
  let targetSource = "url";
  if (!url && repo) {
    url = repo;
    targetSource = "repo";
  }
  if (!url)
    throw new InputError('No scan target: set the "url" input (or "repo").');

  const lang =
    String(get("language") ?? "en")
      .trim()
      .toLowerCase() === "ja"
      ? "ja"
      : "en";

  return {
    target: url,
    targetSource,
    repo,
    minScore: parseScore(get("min-score")),
    failOnCritical: parseBool(
      get("fail-on-critical"),
      "fail-on-critical",
      true,
    ),
    commentOnPr: parseBool(get("comment-on-pr"), "comment-on-pr", true),
    apiBase: normalizeApiBase(get("api-base")),
    githubToken: String(get("github-token") ?? env.GITHUB_TOKEN ?? "").trim(),
    language: lang,
    timeoutMs: Number(get("timeout-seconds") ?? 60) * 1000,
    retries: Number(get("retries") ?? 2),
  };
}

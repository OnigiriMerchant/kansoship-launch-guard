import { readFile } from "node:fs/promises";
import { COMMENT_MARKER } from "./summary.js";

export async function readEventContext(env = process.env) {
  const ctx = {
    eventName: env.GITHUB_EVENT_NAME || "",
    repository: env.GITHUB_REPOSITORY || "",
    apiUrl: (env.GITHUB_API_URL || "https://api.github.com").replace(/\/$/, ""),
    prNumber: null,
  };
  if (env.GITHUB_EVENT_PATH) {
    try {
      const payload = JSON.parse(await readFile(env.GITHUB_EVENT_PATH, "utf8"));
      const n =
        payload?.pull_request?.number ??
        payload?.issue?.number ??
        payload?.number;
      if (Number.isInteger(n)) ctx.prNumber = n;
      if (!ctx.repository && payload?.repository?.full_name)
        ctx.repository = payload.repository.full_name;
    } catch {
      // ignore unreadable event payloads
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
      ...(init.body ? { "Content-Type": "application/json" } : {}),
    },
    signal: AbortSignal.timeout(30000),
  });
  return res;
}

export async function findExistingComment({
  fetchImpl,
  apiUrl,
  repository,
  prNumber,
  token,
}) {
  for (let page = 1; page <= 20; page++) {
    const res = await ghRequest(
      fetchImpl,
      `${apiUrl}/repos/${repository}/issues/${prNumber}/comments?per_page=100&page=${page}`,
      token,
    );
    if (!res.ok) {
      const text = await res.text();
      throw new Error(
        `Listing PR comments failed: HTTP ${res.status} ${text.slice(0, 200)}`,
      );
    }
    const comments = await res.json();
    if (!Array.isArray(comments)) return null;
    const hit = comments.find(
      (c) => typeof c?.body === "string" && c.body.includes(COMMENT_MARKER),
    );
    if (hit) return hit;
    if (comments.length < 100) return null;
  }
  return null;
}

/**
 * Creates or updates exactly one PR comment identified by COMMENT_MARKER.
 * Returns { action: "created" | "updated" | "skipped", reason?, url? }.
 */
export async function upsertPrComment({
  ctx,
  token,
  body,
  enabled = true,
  fetchImpl = globalThis.fetch,
  log = () => {},
}) {
  if (!enabled) return { action: "skipped", reason: "comment-on-pr is false" };
  if (!ctx.eventName.startsWith("pull_request"))
    return {
      action: "skipped",
      reason: `not a pull request event (${ctx.eventName || "none"})`,
    };
  if (!ctx.prNumber)
    return {
      action: "skipped",
      reason: "pull request number not found in event payload",
    };
  if (!ctx.repository)
    return { action: "skipped", reason: "repository not known" };
  if (!token) return { action: "skipped", reason: "no github-token provided" };

  const existing = await findExistingComment({
    fetchImpl,
    apiUrl: ctx.apiUrl,
    repository: ctx.repository,
    prNumber: ctx.prNumber,
    token,
  });
  if (existing) {
    const res = await ghRequest(
      fetchImpl,
      `${ctx.apiUrl}/repos/${ctx.repository}/issues/comments/${existing.id}`,
      token,
      {
        method: "PATCH",
        body: JSON.stringify({ body }),
      },
    );
    if (!res.ok)
      throw new Error(
        `Updating PR comment failed: HTTP ${res.status} ${(await res.text()).slice(0, 200)}`,
      );
    const json = await res.json().catch(() => ({}));
    log(`Updated existing KansoShip Launch Guard comment #${existing.id}.`);
    return { action: "updated", url: json.html_url, id: existing.id };
  }
  const res = await ghRequest(
    fetchImpl,
    `${ctx.apiUrl}/repos/${ctx.repository}/issues/${ctx.prNumber}/comments`,
    token,
    {
      method: "POST",
      body: JSON.stringify({ body }),
    },
  );
  if (!res.ok)
    throw new Error(
      `Creating PR comment failed: HTTP ${res.status} ${(await res.text()).slice(0, 200)}`,
    );
  const json = await res.json().catch(() => ({}));
  log(`Created KansoShip Launch Guard comment #${json.id ?? "?"}.`);
  return { action: "created", url: json.html_url, id: json.id };
}

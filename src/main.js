import { appendFile } from "node:fs/promises";
import { scanTarget, ScanError } from "./api.js";
import { evaluate } from "./evaluate.js";
import { buildSummaryMarkdown, buildCommentBody, badgeUrlFor } from "./summary.js";
import { readConfig, InputError } from "./inputs.js";
import { readEventContext, upsertPrComment } from "./github.js";

const isActions = () => process.env.GITHUB_ACTIONS === "true";

function escapeCmd(s) {
  return String(s)
    .replace(/%/g, "%25")
    .replace(/\r/g, "%0D")
    .replace(/\n/g, "%0A");
}

export function logInfo(msg) {
  console.log(msg);
}
export function logWarning(msg) {
  console.log(isActions() ? `::warning::${escapeCmd(msg)}` : `WARNING: ${msg}`);
}
export function logError(msg) {
  console.log(isActions() ? `::error::${escapeCmd(msg)}` : `ERROR: ${msg}`);
}

export async function setOutputs(outputs, env = process.env) {
  if (!env.GITHUB_OUTPUT) return;
  let text = "";
  for (const [k, v] of Object.entries(outputs)) {
    const value = String(v ?? "");
    if (value.includes("\n")) {
      let delim = "KANSO_EOF";
      while (value.includes(delim)) delim += "_X";
      text += `${k}<<${delim}\n${value}\n${delim}\n`;
    } else {
      text += `${k}=${value}\n`;
    }
  }
  await appendFile(env.GITHUB_OUTPUT, text, "utf8");
}

export async function writeStepSummary(markdown, env = process.env) {
  if (!env.GITHUB_STEP_SUMMARY) return false;
  await appendFile(env.GITHUB_STEP_SUMMARY, markdown + "\n", "utf8");
  return true;
}

/**
 * Runs the guard. Returns { exitCode, outputs, markdown, comment }.
 */
export async function run(config, deps = {}) {
  const fetchImpl = deps.fetchImpl ?? globalThis.fetch;
  const env = deps.env ?? process.env;
  const report = await scanTarget(config.target, {
    apiBase: config.apiBase,
    timeoutMs: config.timeoutMs,
    retries: config.retries,
    fetchImpl,
    sleepImpl: deps.sleepImpl,
    log: logInfo,
  });
  const result = evaluate(report, {
    minScore: config.minScore,
    failOnCritical: config.failOnCritical,
  });
  const summaryOpts = {
    apiBase: config.apiBase,
    minScore: config.minScore,
    failOnCritical: config.failOnCritical,
    language: config.language,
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
    "badge-url": badgeUrlFor(report, result, config.apiBase),
  };
  await setOutputs(outputs, env);
  const wroteSummary = await writeStepSummary(markdown, env);
  if (!wroteSummary) console.log("\n" + markdown);

  let comment = { action: "skipped", reason: "not attempted" };
  if (config.commentOnPr) {
    try {
      const ctx = deps.ctx ?? (await readEventContext(env));
      comment = await upsertPrComment({
        ctx,
        token: config.githubToken,
        body: buildCommentBody(report, result, summaryOpts),
        enabled: true,
        fetchImpl,
        log: logInfo,
      });
      if (comment.action === "skipped")
        logInfo(`PR comment skipped: ${comment.reason}.`);
    } catch (err) {
      // A comment failure (e.g. read-only token on fork PRs) must not mask the scan result.
      comment = { action: "error", reason: err.message };
      logWarning(`Could not post PR comment: ${err.message}`);
    }
  }

  if (!result.passed) {
    for (const r of result.reasons) logError(`KansoShip Launch Guard: ${r}`);
  } else {
    logInfo(
      `KansoShip Launch Guard: passed with score ${result.score}/100 (grade ${result.grade}).`,
    );
  }
  return {
    exitCode: result.passed ? 0 : 1,
    outputs,
    markdown,
    comment,
    result,
    report,
  };
}

export async function main(argv = process.argv.slice(2), env = process.env) {
  let config;
  try {
    config = readConfig(env, argv);
  } catch (err) {
    logError(
      err instanceof InputError ? err.message : String(err?.message ?? err),
    );
    return 2;
  }
  logInfo(
    `KansoShip Launch Guard: scanning ${config.target} via ${config.apiBase}/api/scan ...`,
  );
  try {
    const { exitCode } = await run(config);
    return exitCode;
  } catch (err) {
    const code = err instanceof ScanError ? ` [${err.code}]` : "";
    logError(
      `KansoShip Launch Guard could not complete the scan${code}: ${err?.message ?? err}`,
    );
    const md = [
      "## 🛡️ KansoShip Launch Guard",
      "",
      `❌ Scan could not be completed for \`${config.target}\`.`,
      "",
      `> ${String(err?.message ?? err).replace(/\n/g, " ")}`,
      "",
      `Try again, or run the scan manually at ${config.apiBase}.`,
      "",
    ].join("\n");
    await writeStepSummary(md, env).catch(() => {});
    await setOutputs(
      {
        score: "",
        grade: "",
        passed: "false",
        "critical-count": "",
        "report-url": "",
        "summary-markdown": md,
        share: "",
        "badge-url": "",
      },
      env,
    ).catch(() => {});
    return 2;
  }
}

// Only auto-run from source when executed directly (the bundle gets its own entry call from scripts/build.mjs).
const invokedDirectly = Boolean(
  process.argv[1] && /[\\/]main\.js$/.test(process.argv[1]),
);
if (invokedDirectly) {
  main().then(
    (code) => {
      process.exitCode = code;
    },
    (err) => {
      logError(String(err?.stack ?? err));
      process.exitCode = 2;
    },
  );
}

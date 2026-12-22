import type * as T from "./types.ts";
export const renderJson = (event: T.WatcherEvent): string =>
  `${JSON.stringify(event)}\n`;
function ciCell(row: T.PrSnapshot): string {
  if (row.kind !== "open") return "\u2014";
  const was = row.ci.hadPreviousPassingCi ? ", was ✅" : "";
  switch (row.ci.kind) {
    case "ci-clean":
      return "✅";
    case "ci-pending":
      return `⏳ ${row.ci.pending.length} pending${was}`;
    case "ci-failing":
      return `❌ ${row.ci.failed.length} failed${row.ci.pending.length ? `, ${row.ci.pending.length} pending` : ""}${was}`;
    case "ci-github-rejected":
      return `❌ GitHub reports failing checks${was}`;
    default: {
      const exhaustive: never = row.ci;
      return exhaustive;
    }
  }
}
function reviewCell(row: T.PrSnapshot): string {
  if (row.kind !== "open") return "\u2014";
  const open = row.threads.length;
  return row.reviewAutomationRunning
    ? open
      ? `🤖 running, ${open} open`
      : "🤖 running"
    : open
      ? `📝 ${open} open`
      : "✅";
}
function mergeCell(row: T.PrSnapshot): string {
  if (row.kind === "merged") return "✅ merged";
  if (row.kind === "closed") return "❌ closed";
  if (row.facts.isDraft) return "⏸ draft";
  if (row.facts.reviewDecision === "CHANGES_REQUESTED")
    return "⚠️ changes requested";
  if (
    row.facts.mergeable === "CONFLICTING" ||
    row.facts.mergeStateStatus === "DIRTY" ||
    row.facts.mergeStateStatus === "CONFLICTING"
  )
    return "⚠️ conflict";
  if (row.facts.mergeStateStatus === "BEHIND") return "⏸ behind base";
  return row.facts.mergeable === "UNKNOWN" ? "⏳ computing" : "✅";
}
export function renderStatusTable(rows: T.NonEmpty<T.PrSnapshot>): string {
  const lines = ["| PR | CI | Review | Merge |", "| --- | --- | --- | --- |"];
  for (const row of rows) {
    const url = `https://github.com/${row.context.owner}/${row.context.repo}/pull/${row.context.number}`;
    lines.push(
      `| [#${row.context.number}](${url}) | ${ciCell(row)} | ${reviewCell(row)} | ${mergeCell(row)} |`
    );
  }
  return `${lines.join("\n")}\n`;
}
const CONTROL = /(?:\x1b\[|\x9b)[0-?]*[ -/]*[@-~]|[\x00-\x1f\x7f-\x9f]/g;
const terminalText = (value: string): string =>
  value.replace(/[\t\r]/g, " ").replace(CONTROL, "");
function threadLine(thread: T.ReviewThread): string {
  const comment = thread.firstComment;
  const firstBodyLine = (comment?.body ?? "").split(/\r?\n/, 1)[0] ?? "";
  return [
    thread.id,
    terminalText(comment?.path ?? "None"),
    comment?.line ?? "None",
    terminalText(comment?.authorLogin ?? "None"),
    `isReviewBot=${thread.isReviewBot}`,
    `reviewBotPasses=${thread.reviewBotPasses}`,
    terminalText(firstBodyLine).slice(0, 180),
  ].join(" ");
}
type StatusQueryBlocker = {
  readonly kind: "status-query";
  readonly failures: number;
  readonly failure: { readonly detail: string };
};
function renderBlocker(blocker: T.MergeBlocker | StatusQueryBlocker): string {
  switch (blocker.kind) {
    case "merge-conflicts":
      return [
        "BLOCKER: merge-conflicts",
        `pr=${blocker.pr.number}`,
        `mergeable=${blocker.facts.mergeable}`,
        `mergeStateStatus=${blocker.facts.mergeStateStatus}`,
        "action=resolve merge conflicts before waiting for CI",
      ].join("\n");
    case "review-threads":
      return [
        "BLOCKER: review-threads",
        `pr=${blocker.pr.number}`,
        `unresolved=${blocker.threads.length}`,
        ...blocker.threads.map(threadLine),
      ].join("\n");
    case "failing-checks": {
      const failed = blocker.ci.kind === "ci-failing" ? blocker.ci.failed : [];
      const details = failed.map((check) =>
        terminalText(
          `${check.name} ${check.reportedState} ${check.description} ${check.link}`
        )
      );
      if (blocker.ci.kind === "ci-github-rejected")
        details.push(
          `mergeStateStatus=${blocker.ci.github.mergeStateStatus}`,
          `headRollupState=${blocker.ci.github.headRollupState}`
        );
      return [
        "BLOCKER: failing-checks",
        `pr=${blocker.pr.number}`,
        `failed=${failed.length}`,
        ...details,
      ].join("\n");
    }
    case "merge-ineligible": {
      const action =
        blocker.reason === "closed-without-merge"
          ? "restore or remove the closed PR from the queued stack"
          : blocker.reason === "draft-pr"
            ? "mark the PR ready for review before waiting for the merge queue"
            : blocker.reason === "behind-base"
              ? "update the branch with its base before merging"
              : "resolve the changes-requested review before waiting for the merge queue";
      return [
        `BLOCKER: ${blocker.reason}`,
        `pr=${blocker.pr.number}`,
        `action=${action}`,
      ].join("\n");
    }
    case "status-query":
      return [
        "BLOCKER: status-query",
        `failures=${blocker.failures}`,
        `detail=${terminalText(blocker.failure.detail)}`,
        "action=verify current PR context, GitHub authentication, and API availability, then rearm",
      ].join("\n");
    default: {
      const exhaustive: never = blocker;
      return exhaustive;
    }
  }
}
export function renderPretty(event: T.WatcherEvent): string {
  switch (event.kind) {
    case "QUEUE":
      return `QUEUE: captured ${event.queue.length} PR${event.queue.length === 1 ? "" : "s"} bottom-to-top: ${event.queue.map((pr) => `#${pr.number}`).join(",")}\n`;
    case "STATUS":
      return renderStatusTable(event.rows);
    case "WAITING":
      if (event.reason.kind === "mergeability-unknown")
        return `WAITING: frontier=#${event.frontier.number}; GitHub is still computing mergeability\n`;
      return event.reason.kind === "pending-checks"
        ? `WAITING: frontier=#${event.frontier.number}; ${event.reason.pending.length} check${event.reason.pending.length === 1 ? "" : "s"} pending\n`
        : `WAITING: frontier=#${event.frontier.number} is blocker-free; waiting for merge queue (${event.reason.unmergedCount} PR${event.reason.unmergedCount === 1 ? "" : "s"} unmerged)\n`;
    case "ADVANCE":
      return `ADVANCE: merged #${event.merged.number}; next=#${event.frontier.number}; remaining=${event.remaining}\n`;
    case "RETRY":
      return `RETRY: GitHub status query failed; retrying in ${event.retryInSeconds}s\ndetail=${terminalText(event.failure.detail)}\n`;
    case "BLOCKER":
      return `${renderBlocker(event.blocker)}\n`;
    case "READY": {
      const detail =
        event.scope.kind === "single" && event.scope.pr.kind === "ready-pr"
          ? `\nmergeStateStatus=${event.scope.pr.proof.ci.github.mergeStateStatus}\nreviewDecision=${event.scope.pr.proof.eligibility.reviewDecision}\nisDraft=${event.scope.pr.proof.eligibility.draft === "draft-allowed"}${event.scope.pr.proof.eligibility.draft === "draft-allowed" ? "\nnote=draft allowed (--allow-draft); leave draft \u2014 do not mark ready" : ""}`
          : "";
      return `READY: no merge conflicts, no unresolved review threads, no failing or pending checks${detail}\n`;
    }
    case "COMPLETE":
      return `COMPLETE: queued stack merged (${event.queue.length} PR${event.queue.length === 1 ? "" : "s"})\n`;
    case "TIMEOUT":
      if (event.reason.kind === "pending-checks")
        return "TIMEOUT: checks still pending\n";
      if (event.reason.kind === "mergeability-unknown")
        return "TIMEOUT: GitHub is still computing mergeability\n";
      if (event.reason.kind === "status-unavailable")
        return "TIMEOUT: GitHub status remained unavailable\n";
      return `TIMEOUT: queued stack still has ${event.reason.unmergedCount} PR${event.reason.unmergedCount === 1 ? "" : "s"} unmerged; frontier=#${event.reason.frontier.number}\n`;
    default: {
      const exhaustive: never = event;
      return exhaustive;
    }
  }
}

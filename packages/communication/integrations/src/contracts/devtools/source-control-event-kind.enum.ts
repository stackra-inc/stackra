/**
 * Stackra file contract:
 * Purpose: `SourceControlEventKind`, the kinds of webhook event a source-control Connection normalises: a push, a pull
 *          request change, a comment, and a check or status result.
 * Boundary: an `Enum.of` value plus the type of the same name. An event of a kind not listed is answered `null` by
 *           `parseWebhook`, so a consumer only sees what it can act on.
 * Runtime: isomorphic
 * Governing contract: STA-3551; ADR 0355 (decisions 1 and 6); ADR 0447 (connectors by capability).
 */
import { Enum } from "@stackra/contracts";

/**
 * The source-control event kinds.
 *
 * @example
 * if (event?.kind === SourceControlEventKind.Push) await sync.pull(event.repository, event.ref);
 */
export const SourceControlEventKind = Enum.of({
  /** Commits were pushed to a branch or tag. */
  Push: "push",
  /** A pull request was opened, updated, merged or closed. */
  PullRequest: "pull_request",
  /** A comment was added to a pull request or a commit. */
  Comment: "comment",
  /** A check run or commit status finished. */
  Check: "check",
});

/** One of the codes above. */
export type SourceControlEventKind = Enum.Value<typeof SourceControlEventKind>;

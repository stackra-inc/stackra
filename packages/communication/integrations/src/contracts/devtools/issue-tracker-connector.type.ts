/**
 * Stackra file contract:
 * Purpose: `IssueTrackerConnector`, what an issue tracker's Connection implements (Linear, Jira, GitHub Issues): list
 *          projects and issues (incrementally), read, create and update an issue, comment on it, and verify and
 *          normalise a webhook call, so a board can sync two ways and change provider without new code.
 * Boundary: an interface a Connection implements when its Integration declares `ConnectorKind.IssueTracker` under
 *           `IntegrationCategory.DeveloperTools`. The tracker's permissions apply to the Connection's account. State is
 *           the normalised category; which named state each category means per team is the Connection's setting.
 *           `createIssue` and `comment` are idempotent on their keys. `parseWebhook` throws on a bad signature and
 *           answers `null` for a kind it does not cover.
 * Runtime: isomorphic
 * Governing contract: STA-3551; ADR 0355 (decisions 1 and 6); ADR 0447 (connectors by capability).
 */
import type { DevToolWebhook } from "#contracts/devtools/dev-tool-webhook.type";
import type { IssueTrackerEvent } from "#contracts/devtools/issue-tracker-event.type";
import type { TrackedIssueDraft } from "#contracts/devtools/tracked-issue-draft.type";
import type { TrackedIssuePage } from "#contracts/devtools/tracked-issue-page.type";
import type { TrackedIssuePatch } from "#contracts/devtools/tracked-issue-patch.type";
import type { TrackedIssueQuery } from "#contracts/devtools/tracked-issue-query.type";
import type { TrackedIssue } from "#contracts/devtools/tracked-issue.type";
import type { TrackerProjectPage } from "#contracts/devtools/tracker-project-page.type";

/**
 * An issue tracker account.
 *
 * @example
 * const changed = await tracker.listIssues({ project: "STA", updatedSince: lastSync });
 * await tracker.updateIssue("STA-12", { state: TrackedIssueState.InReview });
 */
export interface IssueTrackerConnector {
  /** The projects (teams) the account can see, a page at a time. */
  listProjects: (cursor?: string) => Promise<TrackerProjectPage>;

  /** The issues `query` selects, most recently updated first, a page at a time. */
  listIssues: (query: TrackedIssueQuery) => Promise<TrackedIssuePage>;

  /**
   * The issue with key `key`.
   *
   * @returns null when it does not exist or the account may not see it.
   */
  getIssue: (key: string) => Promise<TrackedIssue | null>;

  /** Creates an issue in `project`; a repeated `idempotencyKey` returns the first answer and creates nothing. */
  createIssue: (
    project: string,
    draft: TrackedIssueDraft,
    idempotencyKey: string,
  ) => Promise<TrackedIssue>;

  /**
   * Changes issue `key`.
   *
   * @returns the issue as the tracker now holds it.
   */
  updateIssue: (key: string, patch: TrackedIssuePatch) => Promise<TrackedIssue>;

  /** Adds a comment to issue `key`; a repeated `idempotencyKey` adds nothing. */
  comment: (key: string, body: string, idempotencyKey: string) => Promise<void>;

  /**
   * Verifies and normalises one webhook call.
   *
   * @returns the event, or null for a kind this contract does not cover.
   * @throws InvalidSignatureError when the signature does not match the Connection's webhook secret.
   */
  parseWebhook: (call: DevToolWebhook) => Promise<IssueTrackerEvent | null>;
}

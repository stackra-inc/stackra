/**
 * Stackra file contract:
 * Purpose: `SourceControlEvent`, a source-control webhook call normalised: its kind, the delivery id (for dedupe), the
 *          repository, and the ref, commit, pull request or check it is about.
 * Boundary: a type only. `deliveryId` is the host's id of the delivery (GitHub's `X-GitHub-Delivery`), so the
 *           consumer's webhook inbox drops a retried delivery. Fields that do not apply to the kind are absent.
 * Runtime: isomorphic
 * Governing contract: STA-3551; ADR 0355 (decisions 1 and 6); ADR 0447 (connectors by capability).
 */
import type { DevToolUser } from "#contracts/devtools/dev-tool-user.type";
import type { SourceControlEventKind } from "#contracts/devtools/source-control-event-kind.enum";

/** A normalised source-control event. */
export interface SourceControlEvent {
  /** What happened: the event's kind. */
  readonly kind: SourceControlEventKind;

  /** The host's id of this delivery, for dedupe. */
  readonly deliveryId: string;

  /** The repository's `owner/name`. */
  readonly repository: string;

  /** When the host says it happened. */
  readonly occurredAt: Date;

  /** Who caused it. */
  readonly actor?: DevToolUser;

  /** The ref, e.g. `refs/heads/main`, on a push. */
  readonly ref?: string;

  /** The commit it is about: a push's new head, a pull request's head, a check's commit. */
  readonly sha?: string;

  /** The pull request it is about. */
  readonly pullRequest?: number;

  /** The host's action word for a pull request or check (`opened`, `closed`, `completed`), as sent. */
  readonly action?: string;

  /** A check's conclusion (`success`, `failure`, `neutral`, `cancelled`), as sent. */
  readonly conclusion?: string;
}

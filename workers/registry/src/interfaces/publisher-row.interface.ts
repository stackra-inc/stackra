/**
 * Stackra file contract:
 * Purpose: `PublisherRow`: A `publishers` row: the trusted publisher of a scope.
 * Boundary: types only.
 * Runtime: worker
 * Governing contract: ADR 0453 (decisions 3 and 6, as amended 2026-12-09: names per publisher, STA-3976).
 */

/** A `publishers` row: the trusted publisher of a scope. */
export interface PublisherRow {
  /** The scope this publisher may publish to. */
  readonly scope: string;
  /** The `owner/repo` name the workflow must run in. */
  readonly repository: string;
  /** The numeric repository id the token must carry, so a renamed repository cannot take over. */
  readonly repository_id: string;
  /** The numeric owner id the token must carry, so a renamed owner cannot take over. */
  readonly repository_owner_id: string;
  /** The workflow file path the token's `workflow_ref` must name. */
  readonly workflow: string;
  /** The git ref the workflow must run on. */
  readonly ref: string;
  /** The GitHub deployment environment the job must use. */
  readonly environment: string;
  /**
   * The names this publisher may publish: a JSON array of exact names or `*`-ended prefixes (migration 0022). Read
   * only through `publisherCovers`, which fails closed on a missing, empty or malformed list.
   */
  readonly names: string;
}

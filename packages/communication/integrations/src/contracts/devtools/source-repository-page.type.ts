/**
 * Stackra file contract:
 * Purpose: `SourceRepositoryPage`, one page of the repositories a source-control Connection can see, with the cursor of
 *          the next page.
 * Boundary: a type only.
 * Runtime: isomorphic
 * Governing contract: STA-3551; ADR 0355 (decisions 1 and 6); ADR 0447 (connectors by capability).
 */
import type { SourceRepository } from "#contracts/devtools/source-repository.type";

/** A page of repositories. */
export interface SourceRepositoryPage {
  /** The repositories on this page. */
  readonly repositories: readonly SourceRepository[];

  /** The cursor of the next page; undefined on the last. */
  readonly next?: string;
}

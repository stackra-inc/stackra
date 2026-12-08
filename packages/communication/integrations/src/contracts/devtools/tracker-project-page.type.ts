/**
 * Stackra file contract:
 * Purpose: `TrackerProjectPage`, one page of the projects an issue-tracker Connection can see, with the next cursor.
 * Boundary: a type only.
 * Runtime: isomorphic
 * Governing contract: STA-3551; ADR 0355 (decisions 1 and 6); ADR 0447 (connectors by capability).
 */
import type { TrackerProject } from "#contracts/devtools/tracker-project.type";

/** A page of tracker projects. */
export interface TrackerProjectPage {
  /** The projects on this page. */
  readonly projects: readonly TrackerProject[];

  /** The cursor of the next page; undefined on the last. */
  readonly next?: string;
}

/**
 * Stackra file contract:
 * Purpose: `FaultTracker`, the port `fileFaults` files production watch alerts through (STA-3695): find the open issue
 *          that carries a signature, create one, or comment on one. A driver per tracker (`linearFaultTracker`); a
 *          member app may pass its own.
 * Boundary: type only.
 * Runtime: node
 * Governing contract: STA-3695.
 */
import type { FaultGroup } from "#e2e/prod-watch/fault-group.type";

/** Where production watch alerts go. */
export type FaultTracker = {
  /** The id of the open issue that carries `signature`, or `undefined`. */
  readonly findOpen: (signature: string) => Promise<string | undefined>;
  /** Opens an issue for `group` and returns its id. */
  readonly create: (group: FaultGroup) => Promise<string>;
  /** Adds `group`'s new sighting to the issue `id`. */
  readonly comment: (id: string, group: FaultGroup) => Promise<void>;
};

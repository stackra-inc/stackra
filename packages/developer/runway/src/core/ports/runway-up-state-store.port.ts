/**
 * Stackra file contract:
 * Purpose: the `RunwayUpStateStore` port: where `runway up` (STA-3856) keeps its resume file, one per product and
 *          environment, so a run that stopped resumes from the stage that stopped. The node driver writes
 *          `.stackra/runway-up/<product>-<environment>.json`; the memory driver keeps it in a map for tests.
 * Boundary: an abstract class that is its own token. The state holds names, statuses and times, never a value.
 * Runtime: isomorphic
 * Governing contract: STA-3856; ADR 0263 (ports resolve by type).
 */
import { Port } from "@stackra/contracts";

import type { RunwayUpState } from "#core/types/runway-up-state.type";

/** The resume files of `runway up`. */
export abstract class RunwayUpStateStore extends Port {
  /** The state of `product` in `environment`, or `undefined` when no run kept one (or its version is unknown). */
  abstract read(product: string, environment: string): Promise<RunwayUpState | undefined>;

  /** Replaces the state of its product and environment. */
  abstract write(state: RunwayUpState): Promise<void>;
}

/**
 * Stackra file contract:
 * Purpose: `FaultGroup`, the faults of one run that share a signature (STA-3695): the signature, the first fault seen
 *          (the one an issue quotes), how many times it was seen and in which projects, so one alert carries every
 *          variant it showed up in.
 * Boundary: type only.
 * Runtime: node
 * Governing contract: STA-3695.
 */
import type { ProdFault } from "#e2e/prod-watch/prod-fault.type";

/** One fault, however many variants showed it. */
export type FaultGroup = {
  /** The key every fault of the group shares (`faultSignature`), carried on the issue it opens. */
  readonly signature: string;
  /** The first fault seen, the one an issue quotes. */
  readonly first: ProdFault;
  /** How many times the run saw it, across every variant. */
  readonly count: number;
  /** The projects it was seen in, sorted, each once. */
  readonly projects: readonly string[];
};

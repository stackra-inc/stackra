/**
 * Stackra file contract:
 * Purpose: `EgressCheck`, what `assertEgress` answers for a URL it allows: the parsed URL and the addresses it checked.
 * Boundary: a type only. `addresses` is empty where the runtime cannot resolve (a browser, Hermes); the first entry is
 *           the one the Node runtime connects to.
 * Runtime: isomorphic
 * Governing contract: ADR 0546 (decision 2).
 */
import type { EgressAddress } from "#core/types/egress-address.type";

/** An allowed target. */
export interface EgressCheck {
  /** The URL as parsed. */
  readonly url: URL;

  /** Every address the host resolved to, each checked against the floor. */
  readonly addresses: readonly EgressAddress[];
}

/**
 * Stackra file contract:
 * Purpose: `PigstyRtoProfile`, the failover timing profiles of Pigsty's `pg_rto` that a cluster file's
 *          `failover.rto` may name (ADR 0544 decisions 5 and 11): `norm` by default.
 * Boundary: an `Enum.of` value plus the type of the same name; rendered verbatim to the inventory's `pg_rto`.
 * Runtime: isomorphic
 * Governing contract: ADR 0544 (decisions 5 and 11; proposed, STA-3616), ADR 0231.
 */
import { Enum } from "@stackra/contracts";

/** One case per Pigsty RTO profile. */
export const PigstyRtoProfile = Enum.of({
  /** The shortest detection and promotion timers: for a low-latency private network. */
  Fast: "fast",
  /** Pigsty's balanced default; the one Figentra Data uses. */
  Norm: "norm",
  /** Longer timers: fewer false failovers on a noisy network. */
  Safe: "safe",
  /** The longest timers: for nodes far apart. */
  Wide: "wide",
});

/** One of the codes above. */
export type PigstyRtoProfile = Enum.Value<typeof PigstyRtoProfile>;

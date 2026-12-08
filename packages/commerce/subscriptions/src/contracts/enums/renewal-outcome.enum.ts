/**
 * Stackra file contract:
 * Purpose: `RenewalOutcome`, what one renewal charge came to: paid, failed (declined or refused), or pending (the
 *          provider's answer is not final or was lost, so the next sweep asks again under the same reference).
 * Boundary: an `Enum.of` value plus the type of the same name.
 * Runtime: isomorphic
 * Governing contract: STA-3541 (renewals and dunning).
 */
import { Enum } from "@stackra/contracts";

/**
 * The renewal outcomes.
 *
 * @example
 * if (answer.outcome === RenewalOutcome.Failed) scheduleRetry();
 */
export const RenewalOutcome = Enum.of({
  /** The period is paid. */
  Paid: "paid",
  /** The charge was declined or refused. */
  Failed: "failed",
  /** Not final yet; asked again with the same reference, so it is never charged twice. */
  Pending: "pending",
});

/** One of the codes above. */
export type RenewalOutcome = Enum.Value<typeof RenewalOutcome>;

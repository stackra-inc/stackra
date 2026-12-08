/**
 * Stackra file contract:
 * Purpose: `FailureToastOptions`, the options of `toast.failure(error, options)`: the app's own codes, what the next
 *          step does, how long the toast stays and what runs when it closes.
 * Boundary: types only. The words are the catalogue's for the failure's kind, never the caller's, so a failure reads
 *           the same as an inline error and an ErrorState.
 * Runtime: isomorphic
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); ADR 0312; STA-3746.
 */
import type { FailureStep } from "#contracts/enums/failure-step.enum";
import type { FailureOptions } from "#contracts/types/failure-options.type";

/** The options of a failure toast. */
export interface FailureToastOptions extends FailureOptions {
  /** What the next step does; without it the toast has no action. */
  readonly onStep?: ((step: FailureStep) => void) | undefined;
  /** How long the toast stays, in milliseconds; 0 keeps it until it is dismissed. Defaults to the toast's own. */
  readonly timeout?: number | undefined;
  /** Called when the toast closes. */
  readonly onClose?: (() => void) | undefined;
}

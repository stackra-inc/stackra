/**
 * Stackra file contract:
 * Purpose: `Failure`, what `failureOf` makes of a caught error: its kind, its one next step, the machine code it
 *          carried, the reference support finds it by (the envelope's `correlationId`), and the field errors a form
 *          shows on its fields.
 * Boundary: types only. It holds no words: the catalogue words the kind and the step, so every place reads the same.
 * Runtime: isomorphic
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); ADR 0140 (error envelope); STA-3746.
 */
import type { FailureKind } from "#contracts/enums/failure-kind.enum";
import type { FailureStep } from "#contracts/enums/failure-step.enum";

/** A failure, sorted. */
export interface Failure {
  /** What kind of failure it is. */
  readonly kind: FailureKind;
  /** The one next step it offers; `none` when there is nothing to do. */
  readonly step: FailureStep;
  /** The snake_case code the error carried (`order_not_payable`), when it carried one. */
  readonly code?: string | undefined;
  /** The reference support finds the failure by: the envelope's `correlationId`, or a request or trace id. */
  readonly reference?: string | undefined;
  /** The refused input paths and why (`{ "lines.0.quantity": "too_large" }`), for a form to show on its fields. */
  readonly fieldErrors?: Readonly<Record<string, string>> | undefined;
}

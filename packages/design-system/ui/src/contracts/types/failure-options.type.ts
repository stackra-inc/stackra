/**
 * Stackra file contract:
 * Purpose: `FailureOptions`, how an app tunes `failureOf`: its own error codes and the kind each is, read before the
 *          built-in table, so a product's refusals sort the same way everywhere without wording them itself.
 * Boundary: types only.
 * Runtime: isomorphic
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); ADR 0140 (error codes); STA-3746.
 */
import type { FailureKind } from "#contracts/enums/failure-kind.enum";

/** The options of `failureOf`. */
export interface FailureOptions {
  /** The app's own codes and their kinds (`{ order_not_payable: "conflict" }`); they win over the built-in table. */
  readonly codes?: Readonly<Record<string, FailureKind>> | undefined;
}

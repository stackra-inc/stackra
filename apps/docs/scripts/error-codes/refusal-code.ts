/**
 * Stackra file contract:
 * Purpose: `RefusalCode`, one runtime refusal code as `refusalCodes` reads it: the class that declares it, the kind
 *          it declared and the files that declare it.
 * Boundary: type only.
 * Runtime: node
 * Governing contract: ADR 0232 (enforcement amendment of 2026-12-09); ADR 0140; STA-3950.
 */

/** One runtime refusal code. */
export interface RefusalCode {
  /** The class name, such as `PaymentUnknownError`. */
  readonly className: string;

  /** The `ErrorKind` member it declared, such as `Unavailable`, or `unknown`. */
  readonly kind: string;

  /** The declaring files, relative to `packages/`. */
  readonly files: readonly string[];
}

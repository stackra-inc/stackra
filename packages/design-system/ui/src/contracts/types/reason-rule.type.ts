/**
 * Stackra file contract:
 * Purpose: `ReasonRule`, how a confirmation asks why before an action runs: the field's label and hint, whether a
 *          reason is required, and its shortest and longest length. The reason is handed to the caller, trimmed, for
 *          the audit log of the change.
 * Boundary: types only. Every part is optional: the label and hint default to the catalogue's words, a reason is
 *           required unless `isRequired` is false, and it is at most 500 characters.
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (decision 3); STA-3049 and STA-3033 (a reason before an audited change); WCAG 2.2 SC
 *          3.3.1 and 3.3.2.
 */
import type { ReactNode } from "react";

/** How a confirmation asks for a reason. */
export interface ReasonRule {
  /** The field's label, for example "Why is it being refunded?". Defaults to the catalogue's "Reason". */
  readonly label?: ReactNode;
  /** A hint under the field. Defaults to the catalogue's line that the reason is kept with the change. */
  readonly description?: ReactNode;
  /** False to let the person confirm without a reason. Defaults to true. */
  readonly isRequired?: boolean | undefined;
  /** The fewest characters a reason has, after trimming; a shorter one is refused. Defaults to 1 when required. */
  readonly minLength?: number | undefined;
  /** The most characters the field takes. Defaults to 500. */
  readonly maxLength?: number | undefined;
}

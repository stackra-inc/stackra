/**
 * Stackra file contract:
 * Purpose: the props every runtime's `InlineError` takes: the inline form of one error list, for a form or a section
 *          whose work failed. It takes the caught `error` and shows the catalogue's words for its kind (what happened,
 *          then what to do) and its one next step, the same words a toast and an ErrorState show.
 * Boundary: types only. The app says what a step does through `onStep`; without it no step button is drawn. A field's
 *           own rule stays on the field (`FieldError`); this is for the failure of the whole.
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (decision 3); ADR 0140 (error envelope); STA-3746 (one error list, owner approval
 *          2026-12-08); WCAG 2.2 SC 3.3.1 and 4.1.3.
 */
import type { ReactNode } from "react";

import type { FailureStep } from "#contracts/enums/failure-step.enum";
import type { FailureOptions } from "#contracts/types/failure-options.type";

/** Props shared by the web and native `InlineError`. */
export interface InlineErrorContractProps extends FailureOptions {
  /** The caught value: a refusal, an envelope, an HTTP or network error, or anything thrown. */
  readonly error: unknown;
  /** The words of the kind in place of the catalogue's, when the app has better ones. */
  readonly title?: ReactNode;
  /** The detail in place of the catalogue's. */
  readonly description?: ReactNode;
  /** What the next step does (retry, reload, sign in, open settings); without it no step button is drawn. */
  readonly onStep?: ((step: FailureStep) => void) | undefined;
}

/**
 * Stackra file contract:
 * Purpose: the props every runtime's `RequirementAttestForm` takes: the question and kind of answer, the recorded
 *          answer, the locale, whether the submit is the overlay's main action, and the submit handler.
 * Boundary: types only; the form validates the answer (a confirmation ticked, a text not blank, a URL that parses as
 *           `https:` or `http:`), shows the submit pending while `onSubmit` runs and a failure in the catalogue's words
 *           when it rejects. The server validates again.
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (decision 3); ADR 0520 (one main action); STA-3735.
 */
import type { RequirementAttestation } from "#contracts/types/requirement-attestation.type";

/** Props shared by the web and native `RequirementAttestForm`. */
export interface RequirementAttestFormContractProps {
  /** The question and the kind of answer. */
  readonly attestation: RequirementAttestation;
  /** The answer recorded before, shown as the starting value, or null. */
  readonly answer?: string | null | undefined;
  /** The locale the question is picked in. Defaults to the `DesignSystemProvider`'s locale, falling back to `en`. */
  readonly locale?: string | undefined;
  /** True when the submit is the screen's or overlay's one main action (`core`); false draws it as `primary`. Defaults to true. */
  readonly isMainAction?: boolean | undefined;
  /** True to refuse input and the submit. */
  readonly isDisabled?: boolean | undefined;
  /** Called with the answer (`"yes"` for a confirmation); the submit spins until it settles. */
  readonly onSubmit: (answer: string) => Promise<unknown>;
}

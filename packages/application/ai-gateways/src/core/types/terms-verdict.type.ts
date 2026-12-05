/**
 * Stackra file contract:
 * Purpose: `TermsVerdict`, what `checkProviderTerms` answers: the provider may take the call, or the code of the first
 *          term it breaks.
 * Boundary: a type only. A code, never the request's data.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decision 29).
 */

/** The terms check's answer. */
export type TermsVerdict =
  | { readonly ok: true }
  | {
      readonly ok: false;
      /** `region_not_served`, `retention_not_zero`, `minors_not_allowed` or `data_class_not_allowed`. */
      readonly code: string;
    };

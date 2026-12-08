/**
 * Stackra file contract:
 * Purpose: `RequirementAttestFormProps`, the props of the web `RequirementAttestForm` in `requirement-attest-form.tsx`.
 * Boundary: types only; the component and the `./react` entry import it from here.
 * Runtime: browser
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); ADR 0302 (decision 3); STA-3735.
 */
import type { ComponentPropsWithoutRef } from "react";

import type { RequirementAttestFormContractProps } from "#contracts/types/requirement-attest-form-contract-props.type";

/**
 * Props of the web RequirementAttestForm: the shared contract plus the `form` element's own props, passed through. The
 * form submits through the contract's `onSubmit`, so the element's `onSubmit` and `children` are refused.
 */
export type RequirementAttestFormProps = RequirementAttestFormContractProps &
  Omit<
    ComponentPropsWithoutRef<"form">,
    keyof RequirementAttestFormContractProps | "children" | "onSubmit"
  >;

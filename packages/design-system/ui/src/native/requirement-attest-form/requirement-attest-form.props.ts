/**
 * Stackra file contract:
 * Purpose: `RequirementAttestFormProps`, the props of the native `RequirementAttestForm` in `requirement-attest-form.tsx`.
 * Boundary: types only; the component and the `./native` entry import it from here.
 * Runtime: react-native
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); ADR 0302 (decision 3); STA-3735.
 */
import type { ViewProps } from "react-native";

import type { RequirementAttestFormContractProps } from "#contracts/types/requirement-attest-form-contract-props.type";

/** Props of the native RequirementAttestForm: the shared contract plus the wrapping View's own props, passed through. */
export type RequirementAttestFormProps = RequirementAttestFormContractProps &
  Omit<ViewProps, keyof RequirementAttestFormContractProps | "children"> & {
    /** Uniwind's class names on the wrapping View. */
    readonly className?: string | undefined;
  };

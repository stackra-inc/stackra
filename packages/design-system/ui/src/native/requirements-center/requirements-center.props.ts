/**
 * Stackra file contract:
 * Purpose: `RequirementsCenterProps`, the props of the native `RequirementsCenter` in `requirements-center.tsx`.
 * Boundary: types only; the component and the `./native` entry import it from here.
 * Runtime: react-native
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); ADR 0302 (decision 3); STA-3735.
 */
import type { ViewProps } from "react-native";

import type { RequirementsCenterContractProps } from "#contracts/types/requirements-center-contract-props.type";

/** Props of the native RequirementsCenter: the shared contract plus the wrapping View's own props, passed through. */
export type RequirementsCenterProps = RequirementsCenterContractProps &
  Omit<ViewProps, keyof RequirementsCenterContractProps | "children"> & {
    /** Uniwind's class names on the wrapping View. */
    readonly className?: string | undefined;
  };

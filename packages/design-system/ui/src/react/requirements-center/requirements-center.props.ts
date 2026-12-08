/**
 * Stackra file contract:
 * Purpose: `RequirementsCenterProps`, the props of the web `RequirementsCenter` in `requirements-center.tsx`.
 * Boundary: types only; the component and the `./react` entry import it from here.
 * Runtime: browser
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); ADR 0302 (decision 3); STA-3735.
 */
import type { ComponentPropsWithoutRef } from "react";

import type { RequirementsCenterContractProps } from "#contracts/types/requirements-center-contract-props.type";

/** Props of the web RequirementsCenter: the shared contract plus the wrapping `div`'s own props, passed through. */
export type RequirementsCenterProps = RequirementsCenterContractProps &
  Omit<ComponentPropsWithoutRef<"div">, keyof RequirementsCenterContractProps | "children">;

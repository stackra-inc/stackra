/**
 * Stackra file contract:
 * Purpose: `ViewerStackProps`, the native ViewerStack's props: the shared contract and the wrapping View's own props
 *          (class name, test id, style).
 * Boundary: types only.
 * Runtime: react-native
 * Governing contract: ADR 0302 (decision 3); ADR 0305 (rules 10 and 12); STA-3799.
 */
import type { ViewProps } from "react-native";

import type { ViewerStackContractProps } from "#contracts/types/viewer-stack-contract-props.type";

/** Props of the native `ViewerStack`. */
export type ViewerStackProps = ViewerStackContractProps &
  Omit<ViewProps, keyof ViewerStackContractProps | "children">;

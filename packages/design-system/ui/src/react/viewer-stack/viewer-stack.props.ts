/**
 * Stackra file contract:
 * Purpose: `ViewerStackProps`, the web ViewerStack's props: the shared contract and the wrapping element's own
 *          props (class name, id, data attributes).
 * Boundary: types only.
 * Runtime: browser
 * Governing contract: ADR 0302 (decision 3); ADR 0305 (rules 10 and 12); STA-3799.
 */
import type { ComponentProps } from "react";

import type { ViewerStackContractProps } from "#contracts/types/viewer-stack-contract-props.type";

/** Props of the web `ViewerStack`. */
export type ViewerStackProps = ViewerStackContractProps &
  Omit<ComponentProps<"div">, keyof ViewerStackContractProps | "children">;

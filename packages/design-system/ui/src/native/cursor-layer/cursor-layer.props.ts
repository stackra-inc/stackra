/**
 * Stackra file contract:
 * Purpose: `CursorLayerProps`, the props of the native `CursorLayer` in `cursor-layer.tsx`.
 * Boundary: types only; the component and the `./native` entry import it from here.
 * Runtime: react-native
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); ADR 0302 (decision 3); STA-3422.
 */
import type { ViewProps } from "react-native";

import type { CursorLayerContractProps } from "#contracts/types/cursor-layer-contract-props.type";

/**
 * Props of the native CursorLayer: the shared contract plus the root `View`'s own props, passed through (size it with
 * `className`). The layer positions itself and its cursors, so `style` is refused.
 */
export type CursorLayerProps = CursorLayerContractProps &
  Omit<ViewProps, keyof CursorLayerContractProps | "style">;

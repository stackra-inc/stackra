/**
 * Stackra file contract:
 * Purpose: `CursorLayerProps`, the props of the native `CursorLayer` in `cursor-layer.tsx`.
 * Boundary: types only; the component and the `./native` entry import it from here. `className` is declared
 *           explicitly so apps without Uniwind's `ViewProps` augmentation can still pass it.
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
  Omit<ViewProps, keyof CursorLayerContractProps | "style" | "className"> & {
    /**
     * Uniwind classes for the root `View`. Declared here, not inherited from `ViewProps`, because an app sees
     * `className` on `ViewProps` only when Uniwind's type augmentation is in its own program; without it the prop
     * would be refused (TS2322) in a consuming app such as apps/mobile.
     */
    readonly className?: string | undefined;
  };

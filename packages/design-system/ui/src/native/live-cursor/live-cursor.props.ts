/**
 * Stackra file contract:
 * Purpose: `LiveCursorProps`, the props of the native `LiveCursor` in `live-cursor.tsx`.
 * Boundary: types only; the component and the `./native` entry import it from here.
 * Runtime: react-native
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); ADR 0302 (decision 3); STA-3422.
 */
import type { ViewProps } from "react-native";

import type { LiveCursorContractProps } from "#contracts/types/live-cursor-contract-props.type";

/**
 * Props of the native LiveCursor: the shared contract plus the root `View`'s own props, passed through. The cursor
 * places and colours itself and is hidden from VoiceOver and TalkBack, so `children`, `style`, `pointerEvents` and the
 * accessibility-hiding props are refused.
 */
export type LiveCursorProps = LiveCursorContractProps &
  Omit<
    ViewProps,
    | keyof LiveCursorContractProps
    | "children"
    | "style"
    | "pointerEvents"
    | "accessible"
    | "accessibilityElementsHidden"
    | "importantForAccessibility"
  >;

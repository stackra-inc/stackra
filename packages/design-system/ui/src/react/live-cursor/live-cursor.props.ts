/**
 * Stackra file contract:
 * Purpose: `LiveCursorProps`, the props of the web `LiveCursor` in `live-cursor.tsx`.
 * Boundary: types only; the component and the `./react` entry import it from here.
 * Runtime: browser
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); ADR 0302 (decision 3); STA-3422.
 */
import type { ComponentProps } from "react";

import type { LiveCursorContractProps } from "#contracts/types/live-cursor-contract-props.type";

/**
 * Props of the web LiveCursor: the shared contract plus the root `div`'s own props, passed through. The cursor places
 * and colours itself and is decorative, so `children`, `style` and `aria-hidden` are refused: a caller never writes a
 * positioning style for it.
 */
export type LiveCursorProps = LiveCursorContractProps &
  Omit<ComponentProps<"div">, keyof LiveCursorContractProps | "children" | "style" | "aria-hidden">;

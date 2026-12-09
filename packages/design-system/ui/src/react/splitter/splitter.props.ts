/**
 * Stackra file contract:
 * Purpose: `SplitterProps`, the props of the web `Splitter` in `splitter.tsx`: the contract, the pointer's own hooks (a
 *          press, a drag that does something else than resize, the box that stops easing during a drag) and the
 *          strip's own `div` props.
 * Boundary: types only; the component and the `./react` entry import it from here.
 * Runtime: browser
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); ADR 0302 (decision 3); STA-3811.
 */
import type { ComponentPropsWithRef } from "react";

import type { SplitterContractProps } from "#contracts/types/splitter-contract-props.type";

/**
 * Props of the web Splitter: the contract, the pointer hooks and the strip's `div` props, passed through
 * (`aria-controls` naming the box it resizes, `data-slot`, a `className` that places it). It has no content of its own.
 */
export type SplitterProps = SplitterContractProps &
  Omit<ComponentPropsWithRef<"div">, keyof SplitterContractProps | "children"> & {
    /** Called when the splitter is pressed and let go without a drag, disabled or not. */
    readonly onPress?: (() => void) | undefined;
    /**
     * Called on each drag move with the size the pointer asks for (not held inside the range) and the distance moved,
     * instead of resizing; it also reaches a disabled splitter, so a folded box can open when its edge is dragged out.
     */
    readonly onDragMove?: ((value: number, delta: number) => void) | undefined;
    /** A selector of the box around the splitter that takes `data-resizing` during a drag, to turn its easing off. */
    readonly resizing?: string | undefined;
  };

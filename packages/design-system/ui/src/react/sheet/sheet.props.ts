/**
 * Stackra file contract:
 * Purpose: `SheetProps`, the props of the web `Sheet` in `sheet.tsx`.
 * Boundary: types only; the component and the `./react` entry import it from here. The four web-only props
 *           (`onAnimationEnd`, `backdropClassName`, `contentClassName`, `contentStyle`) let a part built on the Sheet
 *           (the drawers addressed by the URL, STA-3051) hear the end of its animation, draw its own scrim and size
 *           its panel, so it builds on this Sheet instead of a copy of it.
 * Runtime: browser
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); ADR 0302 (decision 3); ADR 0165 (HeroUI v3
 *          on web); owner approval 2026-10-31 (STA-1371).
 */
import type { SheetDialogProps as HeroSheetDialogProps } from "@heroui/react";
import type { CSSProperties } from "react";

import type { SheetContractProps } from "#contracts/types/sheet-contract-props.type";

/**
 * Props of the web Sheet: the shared contract plus HeroUI v3's own dialog props, passed through to the dialog. HeroUI's
 * `aria-label` is the contract's `label`, and its physical `left` and `right` edges are the contract's `start` and
 * `end`.
 */
export type SheetProps = SheetContractProps &
  Omit<HeroSheetDialogProps, keyof SheetContractProps | "aria-label" | "onAnimationEnd"> & {
    /** Called when the sheet has finished entering (`true`) or exiting (`false`). */
    readonly onAnimationEnd?: ((isOpen: boolean) => void) | undefined;
    /** Classes added to HeroUI's backdrop layer, the full-screen layer behind the panel (a scrim of its own). */
    readonly backdropClassName?: string | undefined;
    /** Classes added to the panel's frame, which holds a side sheet's width and a bottom sheet's height. */
    readonly contentClassName?: string | undefined;
    /** Inline style of the panel's frame, for a width or a height worked out while the page runs. */
    readonly contentStyle?: CSSProperties | undefined;
  };

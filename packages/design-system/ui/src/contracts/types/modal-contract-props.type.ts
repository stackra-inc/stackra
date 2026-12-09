/**
 * Stackra file contract:
 * Purpose: the props every runtime's `Modal` root takes: a centred dialog that blocks the page behind it. It is the
 *          overlay props (open state and dismissal) plus the parts inside it, an optional trigger, a width (or the
 *          large `window`, with its expanded state and its open-outside key), a vertical position and an accessible
 *          name for a modal with no title. Each runtime's `ModalProps` is this plus its dialog element's own props,
 *          which pass through unchanged.
 * Boundary: types only. The parts are `Modal.Header`, `Modal.Title`, `Modal.Body`, `Modal.Footer` and `Modal.Close`,
 *           and on web `Modal.Expand` for a window; the backdrop, the container and the dialog are the root's own and
 *           are not parts. On native a window is a full-screen page, so its expanded state and keys do nothing there.
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (decision 3); ADR 0303 (decision 7); ADR 0312 (decisions 1 and 2); ADR 0508 (keys);
 *          STA-3811 (the Settings window); WCAG 2.2 SC 2.1.2, 2.4.3 and 4.1.2.
 */
import type { ReactElement, ReactNode } from "react";

import type { OverlayMotion } from "#contracts/enums/overlay-motion.enum";
import type { Size } from "#contracts/enums/size.enum";
import type { OverlayContractProps } from "#contracts/types/overlay-contract-props.type";

/** Props shared by the web and native `Modal`. */
export interface ModalContractProps extends OverlayContractProps {
  /** The modal's parts, usually a header, a body and a footer; any element is allowed. */
  readonly children: ReactNode;
  /**
   * The element that opens the modal when pressed: a Button, or any pressable element. Leave it out for a modal the
   * app opens through `isOpen`. Focus returns to the element that opened the modal when it closes.
   */
  readonly trigger?: ReactElement | undefined;
  /**
   * The dialog's width: `sm`, `md` or `lg` cap it, and `full` fills the screen for a full-screen presentation.
   * `window` is a large window centred over the app, for settings and other big pages: `clamp(960px, 80vw, 1200px)`
   * wide and `clamp(640px, 86vh, 860px)` tall (about 1152 × 774 in a 1440 × 900 viewport), over the theme's backdrop
   * colour at 45 % with no blur, so the app stays in view around it. `Modal.Expand` fills the screen with it; below a
   * 1024 px viewport it is a full-screen sheet, and on native a full-screen page. Defaults to `md`.
   */
  readonly size?: Size | "full" | "window" | undefined;
  /**
   * With `size="window"`: true while the window fills the screen, for a window the app owns (pair it with
   * `onExpandedChange`). It fills the screen only while its page offers Expand, a mounted `Modal.Expand`, so a page
   * without one never stays filled with no way back. Web only.
   */
  readonly isExpanded?: boolean | undefined;
  /** With `size="window"`: whether a window the modal owns starts expanded. Defaults to false. Web only. */
  readonly defaultExpanded?: boolean | undefined;
  /**
   * Called with the new state when `Modal.Expand` is pressed. Keep it to remember the person's choice on the device;
   * the package stores nothing. Web only.
   */
  readonly onExpandedChange?: ((isExpanded: boolean) => void) | undefined;
  /**
   * Opens the page outside the window, as a page of its own: run by Mod+Shift+Enter (⇧⌘↵) while this is the topmost
   * overlay, and listed in the shortcut cheat sheet. The app wires it, usually by closing the modal and going to the
   * page's own address. Web only, as the other keys are (ADR 0508).
   */
  readonly onOpenOutside?: (() => void) | undefined;
  /**
   * The dialog's vertical place on the screen. `auto`, the default, is the runtime's choice (centred, or at the bottom
   * on a narrow web screen). It is `position` and not `placement`, which ADR 0312 keeps for `Placement`.
   */
  readonly position?: "auto" | "top" | "center" | "bottom" | undefined;
  /**
   * How the dialog enters: `slide-up`, `stick-top` (flush with the top) or `slide-side` (from the inline-end side, full
   * height). Left out, it keeps the runtime's own entrance. A reduced motion level fades it instead.
   */
  readonly motion?: OverlayMotion | undefined;
  /** The accessible name for a modal that has no `Modal.Title`; with a title, the title names it. */
  readonly label?: string | undefined;
  /**
   * The modal's primary action, run by `confirmShortcut` (Mod+Enter by default) while this is the topmost overlay, so
   * a person confirms without reaching for the mouse. Page shortcuts pause while any modal is open (ADR 0508).
   */
  readonly onConfirm?: (() => void) | undefined;
  /** The binding of `onConfirm`. Defaults to `mod+enter`. */
  readonly confirmShortcut?: string | undefined;
}

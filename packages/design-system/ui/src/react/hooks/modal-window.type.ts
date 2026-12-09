/**
 * Stackra file contract:
 * Purpose: `ModalWindow`, what a `Modal` with `size="window"` tells the parts inside it: the shape it takes now,
 *          whether the person expanded it, how to expand or restore it, and how a `Modal.Expand` marks its page as one
 *          that offers Expand.
 * Boundary: types only; `useModalWindow` builds it and the web `Modal` provides it through `ModalWindowContext`.
 * Runtime: browser
 * Governing contract: ADR 0305 (rule 12: one declaration per file); STA-3811 (the Settings window).
 */
import type { ModalWindowShape } from "#contracts/enums/modal-window-shape.enum";

/** The state of one window modal. */
export interface ModalWindow {
  /** The shape the window takes now: `window`, `expanded` or `sheet`. */
  readonly shape: ModalWindowShape;
  /** True while the person wants the window to fill the screen; it does while its page offers Expand. */
  readonly isExpanded: boolean;
  /** Expands (true) or restores (false) the window, and reports it through `onExpandedChange`. */
  readonly setExpanded: (isExpanded: boolean) => void;
  /** Marks the page as one that offers Expand while a `Modal.Expand` is mounted; returns the call that takes it back. */
  readonly offerExpand: () => () => void;
}

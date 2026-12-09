/**
 * Stackra file contract:
 * Purpose: `useModalWindow`, the state of a `Modal` with `size="window"`: whether the person expanded it (controlled
 *          by `isExpanded`, or kept from `defaultExpanded`, and reported through `onExpandedChange` so the app can
 *          remember it on the device), whether the page in it offers Expand (a mounted `Modal.Expand`), and the shape
 *          that follows from them and the viewport (`modalWindowShapeOf`).
 * Boundary: state only, and null for a modal that is not a window. The caller says whether the viewport is compact;
 *           the web `Modal` draws each shape and hands the state to `Modal.Expand` through `ModalWindowContext`. It
 *           keeps nothing in storage: remembering the choice is the app's. On native the window is always a
 *           full-screen page, so native has no window state to keep.
 * Runtime: browser
 * Governing contract: ADR 0302 (decision 3); STA-3811 (the Settings window: Expand on big pages, remembered per
 *          device by the app).
 */
import { useCallback, useMemo, useState } from "react";

import type { ModalContractProps } from "#contracts/types/modal-contract-props.type";
import { modalWindowShapeOf } from "#core/functions/modal-window-shape-of.function";
import type { ModalWindow } from "#react/hooks/modal-window.type";

/** What `useModalWindow` reads: the modal's own props, and whether the viewport is compact. */
interface ModalWindowOptions extends Pick<
  ModalContractProps,
  "size" | "isExpanded" | "defaultExpanded" | "onExpandedChange"
> {
  /** True below the desktop breakpoint (1024 px), where the window is a full-screen sheet. */
  readonly isCompact: boolean;
}

/**
 * Owns the expanded state of a window modal.
 *
 * @example
 * const state = useModalWindow({ size, isExpanded, defaultExpanded, onExpandedChange, isCompact });
 * // state?.shape is "window", "expanded" or "sheet"; state is null when `size` is not "window".
 */
export function useModalWindow({
  size,
  isExpanded,
  defaultExpanded = false,
  onExpandedChange,
  isCompact,
}: ModalWindowOptions): ModalWindow | null {
  const [own, setOwn] = useState(defaultExpanded);
  const [offers, setOffers] = useState(0);
  const expanded = isExpanded ?? own;
  const setExpanded = useCallback(
    (next: boolean) => {
      // A window the app owns waits for the app to pass the new `isExpanded`.
      if (isExpanded === undefined) setOwn(next);
      onExpandedChange?.(next);
    },
    [isExpanded, onExpandedChange],
  );
  const offerExpand = useCallback(() => {
    setOffers((count) => count + 1);
    return () => setOffers((count) => count - 1);
  }, []);
  return useMemo(
    () =>
      size === "window"
        ? {
            shape: modalWindowShapeOf({ isCompact, isExpanded: expanded, canExpand: offers > 0 }),
            isExpanded: expanded,
            setExpanded,
            offerExpand,
          }
        : null,
    [size, isCompact, expanded, offers, setExpanded, offerExpand],
  );
}

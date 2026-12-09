/**
 * Stackra file contract:
 * Purpose: the web `Modal.Expand`: the Expand button (⤢) of a `Modal` with `size="window"`. A press fills the screen
 *          with the window, and a second press restores its size. Its name and its tooltip say what a press does
 *          ("Expand", then "Restore"), so it carries no pressed state (a toggle's name must not change). While it is
 *          mounted the page offers Expand: the window fills the screen only then, so a page without it never stays
 *          filled with no way back.
 * Boundary: draws nothing outside a window and in the compact sheet, which has no room to expand into. The state is
 *           the modal's (`isExpanded`, `defaultExpanded`, `onExpandedChange`) and the words are the `ui` catalogue's
 *           (`ui::modal_window.*`). The app decides which pages offer it by placing it, usually in the header row.
 * Runtime: browser
 * Governing contract: ADR 0302 (decision 3); WAI-ARIA button; WCAG 2.2 SC 1.4.13 and 4.1.2; STA-3811 (Expand on big
 *          pages).
 */
import { use, useLayoutEffect, type ReactElement } from "react";

import { MODAL_WINDOW_KEYS } from "#core/constants/modal-window-keys.constant";
import { useUiText } from "#react/hooks/use-ui-text";
import { IconButton } from "#react/icon-button/icon-button";
import type { ModalExpandProps } from "#react/modal/modal-expand.props";
import { ModalWindowContext } from "#react/modal/modal-window-context";
import { Tooltip } from "#react/tooltip/tooltip";

const K = MODAL_WINDOW_KEYS.ui.modal_window;

/** The window's Expand button: fills the screen with the window, then restores its size. */
export function ModalExpand({
  variant = "ghost",
  size = "sm",
  ...rest
}: ModalExpandProps): ReactElement | null {
  const t = useUiText();
  const state = use(ModalWindowContext);
  const offer = state?.offerExpand;
  // Before the first paint, so a window that opens expanded never shows at its own size first.
  useLayoutEffect(() => offer?.(), [offer]);
  if (state === null || state.shape === "sheet") return null;
  const label = t(state.isExpanded ? K.restore : K.expand);
  return (
    <Tooltip content={label}>
      <IconButton
        {...rest}
        variant={variant}
        size={size}
        icon={state.isExpanded ? "minimize-2" : "maximize-2"}
        label={label}
        onPress={() => state.setExpanded(!state.isExpanded)}
      />
    </Tooltip>
  );
}

/**
 * Stackra file contract:
 * Purpose: `ModalShortcuts`, the keyboard layer of an open Modal: it makes the dialog the topmost overlay scope (page
 *          shortcuts pause) and registers its own actions there: confirm (Mod+Enter) and open the page outside the
 *          window (Mod+Shift+Enter).
 * Boundary: renders its children inside `ShortcutOverlayScope`; Escape stays React Aria's. An action is registered
 *           only when its handler is given.
 * Runtime: browser
 * Governing contract: ADR 0508 (scopes; Mod+Enter confirm); STA-3811 (⇧⌘↵ opens the page outside the window).
 */
import { STANDARD_SHORTCUTS, type ShortcutAction } from "@stackra/shortcuts";
import { ShortcutOverlayScope, useShortcutActions } from "@stackra/shortcuts/react";
import type { ReactElement, ReactNode } from "react";

import { MODAL_WINDOW_KEYS } from "#core/constants/modal-window-keys.constant";
import { UI_KEYS } from "#core/constants/ui-keys.constant";
import { useUiText } from "#react/hooks/use-ui-text";

/** Registers the modal's actions inside the overlay scope, so their keys run only while it is the topmost overlay. */
function OverlayActions({ actions }: { readonly actions: readonly ShortcutAction[] }): null {
  useShortcutActions(actions);
  return null;
}

/** The modal's overlay scope, its confirm key and its open-outside key. */
export function ModalShortcuts({
  children,
  onConfirm,
  confirmShortcut,
  onOpenOutside,
}: {
  readonly children?: ReactNode;
  readonly onConfirm?: (() => void) | undefined;
  readonly confirmShortcut?: string | undefined;
  readonly onOpenOutside?: (() => void) | undefined;
}): ReactElement {
  const t = useUiText();
  const actions: ShortcutAction[] = [];
  if (onConfirm !== undefined)
    actions.push({
      id: "overlay.confirm",
      label: t(UI_KEYS.ui.shortcuts.confirm),
      shortcut: confirmShortcut ?? STANDARD_SHORTCUTS["overlay.confirm"] ?? "mod+enter",
      run: onConfirm,
    });
  if (onOpenOutside !== undefined)
    actions.push({
      id: "overlay.open_outside",
      label: t(MODAL_WINDOW_KEYS.ui.modal_window.open_outside),
      shortcut: "mod+shift+enter",
      run: onOpenOutside,
    });
  return (
    <ShortcutOverlayScope>
      <OverlayActions actions={actions} />
      {children}
    </ShortcutOverlayScope>
  );
}

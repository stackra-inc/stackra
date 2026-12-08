/**
 * Stackra file contract:
 * Purpose: `useUnsavedGuard({ isDirty, onOpenChange, onDiscard })`, the confirmation of the `unsaved` cost at an
 *          overlay's own dismissal (`confirmationOf("unsaved", { place: "overlay" })` is `inline`): handed to a Drawer,
 *          Sheet or Modal as its `onOpenChange`, it lets a clean overlay close at once and makes a dirty one ask
 *          inside itself, through the `InlineConfirm` that `inlineConfirm` is spread onto. Confirming drops the work
 *          (`onDiscard`) and closes; cancelling keeps the overlay and its work.
 * Boundary: internal logic in the shared React layer, exported from both entries; it draws nothing. The overlay must
 *           be controlled by the app (`isOpen` with this `onOpenChange`), so the guard can keep it open.
 * Runtime: isomorphic
 * Governing contract: ADR 0004 §1 (layer direction); STA-3049 (a confirm inside the drawer); WCAG 2.2 SC 3.3.4.
 */
import { useState } from "react";

import type { UnsavedGuard } from "#contracts/types/unsaved-guard.type";
import type { UnsavedGuardOptions } from "#contracts/types/unsaved-guard-options.type";

/**
 * Guards an overlay that holds unsaved work.
 *
 * @example
 * const guard = useUnsavedGuard({ isDirty, onOpenChange: setOpen, onDiscard: form.reset });
 * <Drawer isOpen={isOpen} onOpenChange={guard.onOpenChange}>
 *   …
 *   <InlineConfirm {...guard.inlineConfirm} title="Discard your changes?" confirmLabel="Discard" />
 * </Drawer>
 */
export function useUnsavedGuard({
  isDirty,
  onOpenChange,
  onDiscard,
}: UnsavedGuardOptions): UnsavedGuard {
  const [isAsking, setAsking] = useState(false);
  return {
    onOpenChange: (isOpen) => {
      // Opening, or closing with nothing to lose, goes straight through.
      if (isOpen || !isDirty) {
        setAsking(false);
        onOpenChange?.(isOpen);
        return;
      }
      setAsking(true);
    },
    inlineConfirm: {
      isOpen: isAsking,
      onConfirm: () => {
        setAsking(false);
        onDiscard?.();
        onOpenChange?.(false);
      },
      onCancel: () => setAsking(false),
    },
  };
}

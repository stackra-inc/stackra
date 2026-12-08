/**
 * Stackra file contract:
 * Purpose: `UnsavedGuard`, what `useUnsavedGuard` returns: the open-state handler to hand the overlay, which asks
 *          before a dirty overlay closes, and the props of the `InlineConfirm` that asks.
 * Boundary: types only.
 * Runtime: isomorphic
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); STA-3049 (confirm by cost).
 */

/** What `useUnsavedGuard` returns. */
export interface UnsavedGuard {
  /** The overlay's `onOpenChange`: closing a dirty overlay opens the question instead. */
  readonly onOpenChange: (isOpen: boolean) => void;
  /** Spread onto the `InlineConfirm` rendered inside the overlay. */
  readonly inlineConfirm: {
    /** True while the question shows. */
    readonly isOpen: boolean;
    /** Drops the work and closes the overlay. */
    readonly onConfirm: () => void;
    /** Keeps the overlay open with its work. */
    readonly onCancel: () => void;
  };
}

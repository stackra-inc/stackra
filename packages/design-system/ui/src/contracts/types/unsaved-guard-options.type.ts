/**
 * Stackra file contract:
 * Purpose: `UnsavedGuardOptions`, what `useUnsavedGuard` guards: whether the overlay holds unsaved work, the overlay's
 *          own open-state setter, and what dropping the work does.
 * Boundary: types only.
 * Runtime: isomorphic
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); STA-3049 (confirm by cost).
 */

/** The options of `useUnsavedGuard`. */
export interface UnsavedGuardOptions {
  /** True while the overlay holds work that closing it would lose. */
  readonly isDirty: boolean;
  /** The overlay's own open-state setter, called when it may really close (or open). */
  readonly onOpenChange?: ((isOpen: boolean) => void) | undefined;
  /** Drops the work (resets the form) once the person confirms; called just before the overlay closes. */
  readonly onDiscard?: (() => void) | undefined;
}

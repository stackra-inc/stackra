/**
 * Stackra file contract:
 * Purpose: `ActionUndo`, what a `reversible` action offers once it has run: the toast's message and the Undo that puts
 *          the change back, with the undo toast's own options (its countdown, its button's name, what runs when the
 *          change is kept).
 * Boundary: types only; the CostButton shows it through `toast.undo`, so a `ToastProvider` must be mounted.
 * Runtime: isomorphic
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); ADR 0312; STA-3049 (confirm by cost);
 *          WCAG 2.2 SC 2.2.1.
 */
import type { ToastUndoOptions } from "#contracts/types/toast-undo-options.type";

/** The Undo a reversible action offers in a toast once it has run. */
export interface ActionUndo extends ToastUndoOptions {
  /** The toast's message, saying what was done: "Project archived". */
  readonly message: string;
}

/**
 * Stackra file contract:
 * Purpose: the props every runtime's `InlineConfirm` takes: a short question asked inside the overlay that owns the
 *          work (a drawer, a sheet, a modal), over its content, with a cancel and a confirm button. Cancel, and Escape
 *          on web, put the person back where they were; confirm runs `onConfirm`.
 * Boundary: types only. Render it as the last child of the overlay, which it covers; it draws nothing while
 *           `isOpen` is false. It is the confirmation of the `unsaved` cost at an overlay's own dismissal
 *           (`confirmationOf`); `useUnsavedGuard` wires it to the overlay's open state.
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (decision 3); STA-3049 (confirm by cost, owner approval 2026-12-08); WAI-ARIA
 *          `alertdialog`; WCAG 2.2 SC 2.1.2, 2.4.3 and 3.3.4.
 */
import type { ReactNode } from "react";

/** Props shared by the web and native `InlineConfirm`. */
export interface InlineConfirmContractProps {
  /** True while the question shows. */
  readonly isOpen: boolean;
  /** The question, worded as a decision: "Discard your changes?". It names the question for assistive technology. */
  readonly title: ReactNode;
  /** What confirming loses, read out with the question: "Your edits to this order will be lost.". */
  readonly description?: ReactNode;
  /** The confirm button's words, the verb again: "Discard". */
  readonly confirmLabel: string;
  /** The cancel button's words. Defaults to the catalogue's "Cancel". It takes focus first. */
  readonly cancelLabel?: string | undefined;
  /** `danger`, the default, draws the confirm button red; `default` draws it as the primary button. */
  readonly tone?: "default" | "danger" | undefined;
  /** True while the confirmed work runs: the confirm button shows it is busy, and nothing closes the question. */
  readonly isLoading?: boolean | undefined;
  /**
   * Called on confirm. Return a promise for work that takes time: the confirm button shows it is busy until it
   * settles, and the app closes the question when it resolves.
   */
  readonly onConfirm?: (() => unknown) | undefined;
  /** Called on cancel, and on Escape on web. */
  readonly onCancel?: (() => void) | undefined;
}

/**
 * Stackra file contract:
 * Purpose: the props every runtime's `PressAgainButton` takes: a Button whose first press arms it and whose second
 *          press, within `timeout` (four seconds by default), confirms. While armed its label says what the second
 *          press does; it disarms when the time runs out, when focus leaves it, or on Escape (web).
 * Boundary: types only. It is the confirmation of the `unsaved` cost on a button (`confirmationOf`): throwing away the
 *           person's own work that is quick to redo. An action that reaches people, moves money or cannot be undone
 *           never uses it.
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (decision 3); STA-3049 (confirm by cost, owner approval 2026-12-08); WCAG 2.2 SC 2.2.1,
 *          3.3.4 and 4.1.3.
 */
import type { ButtonContractProps } from "#contracts/types/button-contract-props.type";

/** Props shared by the web and native `PressAgainButton`; the Button's own props pass through. */
export interface PressAgainButtonContractProps extends Omit<
  ButtonContractProps,
  "onPress" | "action"
> {
  /** The label while armed, for example "Press again to discard". Defaults to the catalogue's "Press again to confirm". */
  readonly armedLabel?: string | undefined;
  /** How long it stays armed, in milliseconds. Defaults to 4000. */
  readonly timeout?: number | undefined;
  /**
   * Called on the second press. Return a promise for work that takes time: the button shows it is busy and refuses
   * presses until it settles.
   */
  readonly onConfirm?: (() => unknown) | undefined;
}

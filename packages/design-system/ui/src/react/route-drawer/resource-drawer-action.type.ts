/**
 * Stackra file contract:
 * Purpose: `ResourceDrawerAction`, one action of a `ResourceDrawer`'s footer: its words, what it does (a handler, or
 *          the id of a form it submits), and whether it is busy or unavailable. The primary action also answers ⌘↵.
 * Boundary: types only.
 * Runtime: browser
 * Governing contract: ADR 0305 (one declaration per file); ADR 0508 (Mod+Enter confirms); STA-3051.
 */
import type { ButtonVariant } from "#contracts/enums/button-variant.enum";
import type { IconSlot } from "#contracts/types/icon-slot.type";

/** One footer action of a `ResourceDrawer`. */
export interface ResourceDrawerAction {
  /** The action's words, in the app's language. */
  readonly label: string;
  /** What a press (or ⌘↵ for the primary) does. */
  readonly onPress?: (() => void) | undefined;
  /** The id of a form in the drawer that a press submits, through the form's own submit and validation. */
  readonly form?: string | undefined;
  /** True while the action runs: presses are refused and a spinner shows. */
  readonly isLoading?: boolean | undefined;
  /** True when the action cannot run now. */
  readonly isDisabled?: boolean | undefined;
  /** The look of a secondary action; the primary is always `primary`. Defaults to `secondary`. */
  readonly variant?: ButtonVariant | undefined;
  /** An icon before the words. */
  readonly icon?: IconSlot;
}

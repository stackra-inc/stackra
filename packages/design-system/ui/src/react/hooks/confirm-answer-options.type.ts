/**
 * Stackra file contract:
 * Purpose: `ConfirmAnswerOptions`, what `useConfirmAnswer` takes: whether the dialog shows, the name to type and its
 *          label, and whether a reason is asked and by which rule.
 * Boundary: types only; internal to the shared React layer, which the web and native ReasonDialog and
 *           HoldConfirmDialog use.
 * Runtime: isomorphic
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); ADR 0004 §1; STA-3049.
 */
import type { ReasonRule } from "#contracts/types/reason-rule.type";

/** What a confirm dialog asks of the person before its confirm works. */
export interface ConfirmAnswerOptions {
  /** Whether the dialog shows: each opening starts empty. */
  readonly isShown: boolean;
  /** The name to type before the confirm works; left out, no name is asked. */
  readonly name?: string | undefined;
  /** The name field's label. Defaults to the catalogue's `Type "{name}" to confirm`. */
  readonly nameLabel?: string | undefined;
  /** True when a reason is asked. */
  readonly asksReason: boolean;
  /** How the reason is asked: its label, hint, whether it is required (the default) and its lengths. */
  readonly reason?: ReasonRule | undefined;
}

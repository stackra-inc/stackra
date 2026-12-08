/**
 * Stackra file contract:
 * Purpose: the props of a toast on every runtime: what `toast(message, options)` takes (a tone and icon, a
 *          description, one action, how long it stays, a close callback) and what `ToastProvider` takes (the
 *          accessible name of the dismiss button and the screen edge). HeroUI names the tone `variant`, the edge
 *          `placement` and its native timeout `duration`; the contract keeps `tone`, `position` and `timeout`. The tone
 *          is the feedback family's (STA-3748): `ai` and `loading` too, a `loading` toast staying until it is closed.
 * Boundary: types only. The message and description are plain strings so one call reads the same on web and native;
 *           the dismiss button's name is the provider's, because a toast is created far from any component.
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (decision 3); ADR 0303 (decision 7); ADR 0312 (decisions 1 to 3); WCAG 2.2 SC 4.1.3
 *          and 2.2.1.
 */
import type { FeedbackTone } from "#contracts/enums/feedback-tone.enum";
import type { FeedbackContractProps } from "#contracts/types/feedback-contract-props.type";
import type { ToastAction } from "#contracts/types/toast-action.type";
import type { ToastAvatar } from "#contracts/types/toast-avatar.type";

/** The options of one toast, as the second argument of `toast(message, options)`. */
export interface ToastContractProps extends FeedbackContractProps<FeedbackTone> {
  /** A second line under the message. */
  readonly description?: string | undefined;
  /** One action beside the message. A toast with an action stays 8000 ms by default, so the action can be reached. */
  readonly action?: ToastAction | undefined;
  /** How long the toast stays, in milliseconds. 0 keeps it until it is dismissed. Defaults to 4000, or 8000 when the toast has an action. */
  readonly timeout?: number | undefined;
  /** The person the toast is about, drawn in place of the tone icon; the `bubble` look is made for it. */
  readonly avatar?: ToastAvatar | undefined;
  /** Called when the toast closes, whether it timed out, was dismissed or was closed from code. */
  readonly onClose?: (() => void) | undefined;
}

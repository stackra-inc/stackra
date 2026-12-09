/**
 * Stackra file contract:
 * Purpose: `MainActionContractProps`, the props that make a `Button` its view's one main action (ADR 0520): it draws
 *          in the core variant; on the web its key sits in an inset keycap at the inline end, and while its work runs
 *          (`isLoading`, or the promise `onPress` returned) a route line travels along its bottom edge and ends in a
 *          check once the promise resolves. On a phone it is the flat core button, busy while the work runs.
 * Boundary: types only; each runtime's `Button` takes it beside its own `ButtonProps`. With `isMainAction` the union
 *           refuses every variant but the core, so a secondary, quiet or destructive button never carries the keycap or
 *           the route. One per view (a dialog or a drawer has its own) is the caller's rule: no type can count it.
 * Runtime: isomorphic
 * Governing contract: ADR 0520 (one main action, the core); ADR 0302 (decision 3: one API on web and native); ADR 0508
 *          (the key it shows).
 */
import type { ButtonVariant } from "#contracts/enums/button-variant.enum";

/** Props shared by the web and native `Button`: `isMainAction` with the core variant, or an ordinary button. */
export type MainActionContractProps =
  | {
      /**
       * True: the view's one main action, drawn in the core variant (`variant` may be left out). On the web its
       * `shortcut` (or its `action`'s) shows in an inset keycap at the inline end and joins its accessible name
       * ("Approve A"); pressed, the keycap sinks. While the work runs (`isLoading`, or the promise `onPress` returns)
       * a route line travels along the bottom edge in place of the spinner; when the promise resolves it ends in a
       * check, said as "Done". A rejection, or `isLoading` turning false, ends it without the check. Reduced motion
       * holds the line still. Without a key it is the flat core button, and on a phone it is that button, busy while
       * the work runs.
       */
      readonly isMainAction: true;
      /** The core, the only variant a main action takes. */
      readonly variant?: Extract<ButtonVariant, "core"> | undefined;
    }
  | {
      /** False or left out: an ordinary button. */
      readonly isMainAction?: false | undefined;
      /** The emphasis and colour of the button. Defaults to `primary`. */
      readonly variant?: ButtonVariant | undefined;
    };

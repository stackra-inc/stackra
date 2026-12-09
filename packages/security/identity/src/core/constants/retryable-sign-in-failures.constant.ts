/**
 * Stackra file contract:
 * Purpose: `RETRYABLE_SIGN_IN_FAILURES`, the `SignInFailureReason`s a user may simply try again after (STA-3966): the
 *          provider was unavailable, or the verified session could not be handed over. `BffService` adds
 *          `sign_in_retry=1` beside `sign_in_error=1` for them, so the app can say "try again" instead of "refused".
 * Boundary: a module-level constant; every other reason is a user or attack failure and is answered the same way.
 * Runtime: isomorphic
 * Governing contract: STA-3966.
 */
import { SignInFailureReason } from "#core/enums/sign-in-failure-reason.enum";

/** The reasons a sign-in may be tried again after. */
export const RETRYABLE_SIGN_IN_FAILURES: ReadonlySet<SignInFailureReason> =
  new Set<SignInFailureReason>([
    SignInFailureReason.ProviderUnavailable,
    SignInFailureReason.CompletionFailed,
  ]);

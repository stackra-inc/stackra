/**
 * Stackra file contract:
 * Purpose: `transientReasonOf(message)`, whether a failed deploy command's message is a transient platform failure
 *          (`TRANSIENT_PLATFORM_ERRORS`), and if so the short reason a retry line prints; `undefined` for any other
 *          failure, which is never retried.
 * Boundary: pure; reads the message only (already masked by the caller), returns a fixed reason, never the message.
 * Runtime: isomorphic
 * Governing contract: STA-3696.
 */
import { TRANSIENT_PLATFORM_ERRORS } from "#core/constants/transient-platform-errors.constant";

/**
 * The reason `message` is worth a retry, or `undefined` when it is not transient.
 *
 * @example
 * transientReasonOf("✘ [ERROR] listing containers failed: 503"); // "listing containers failed"
 * transientReasonOf("✘ [ERROR] Authentication error [code: 10000]"); // undefined
 */
export function transientReasonOf(message: string): string | undefined {
  return TRANSIENT_PLATFORM_ERRORS.find(({ pattern }) => pattern.test(message))?.reason;
}

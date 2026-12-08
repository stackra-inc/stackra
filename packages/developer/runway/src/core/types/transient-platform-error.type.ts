/**
 * Stackra file contract:
 * Purpose: `TransientPlatformError`, one entry of `TRANSIENT_PLATFORM_ERRORS`: the pattern a failed deploy command's
 *          message is matched against, and the short reason a retry line prints.
 * Boundary: type only.
 * Runtime: isomorphic
 * Governing contract: STA-3696.
 */

/** One transient failure: what the message holds, and the reason a retry line names. */
export type TransientPlatformError = {
  /** Matched against the failed command's message (case-insensitive). */
  readonly pattern: RegExp;
  /** The short reason, printed on the retry line (`the platform answered 5xx`). */
  readonly reason: string;
};

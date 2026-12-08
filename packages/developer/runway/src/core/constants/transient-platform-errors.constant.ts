/**
 * Stackra file contract:
 * Purpose: `TRANSIENT_PLATFORM_ERRORS`, the documented list of platform failures a deploy retries (STA-3696): each a
 *          pattern matched against a failed command's message and the short reason a retry line prints. A failure
 *          that matches none is not retried: it fails the deploy at once with its own message.
 * Boundary: a constant only. The list is deliberately narrow: an answer the platform gives when it is briefly
 *           unavailable, rate limiting or a dropped connection, never an answer about the request itself (a bad
 *           config, a refused token, a migration conflict), which a retry would only repeat.
 * Runtime: isomorphic
 * Governing contract: ADR 0352 (decision 6: one deploy path); STA-3696 (a "listing containers failed" answer failed a
 *                     whole Tanel launch deploy and a person reran it).
 */

import type { TransientPlatformError } from "#core/types/transient-platform-error.type";

/** Every platform failure a deploy retries, in the order they are tried. */
export const TRANSIENT_PLATFORM_ERRORS: readonly TransientPlatformError[] = Object.freeze([
  // Cloudflare's control plane lists the account's containers on every Worker upload; a hiccup there fails the upload.
  { pattern: /listing containers failed/i, reason: "listing containers failed" },
  // The words, not a bare status number: a number alone also matches ids and line numbers in a log.
  {
    pattern:
      /bad gateway|service unavailable|gateway time-?out|received a malformed response from the api/i,
    reason: "the platform answered 5xx",
  },
  {
    pattern: /an internal error occurred|internal server error/i,
    reason: "the platform had an internal error",
  },
  { pattern: /too many requests|rate limit/i, reason: "the platform rate-limited the request" },
  {
    pattern:
      /ECONNRESET|ETIMEDOUT|ECONNREFUSED|EAI_AGAIN|socket hang up|fetch failed|network error|request timed out/i,
    reason: "the connection to the platform dropped",
  },
]);

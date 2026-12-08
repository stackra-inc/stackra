/**
 * Stackra file contract:
 * Purpose: unit tests of `transientReasonOf`: each documented transient platform failure gives its reason, and a
 *          failure about the request itself (a refused token, a bad config, a migration conflict) gives none.
 * Boundary: test only; pure.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); STA-3696.
 */
import { describe, expect, it } from "@stackra/testing";

import { transientReasonOf } from "#core/functions/transient-reason-of.function";

describe(transientReasonOf, () => {
  /** The documented list, one example each. */
  it.each([
    ["✘ [ERROR] listing containers failed", "listing containers failed"],
    [
      "A request to the Cloudflare API failed: 503 Service Unavailable",
      "the platform answered 5xx",
    ],
    ["502 Bad Gateway", "the platform answered 5xx"],
    ["An internal error occurred. [code: 10013]", "the platform had an internal error"],
    ["429 Too Many Requests", "the platform rate-limited the request"],
    [
      "request to https://api.cloudflare.com failed, reason: socket hang up",
      "the connection to the platform dropped",
    ],
    ["getaddrinfo EAI_AGAIN api.cloudflare.com", "the connection to the platform dropped"],
  ])("names %j as transient", (message, reason) => {
    expect(transientReasonOf(message)).toBe(reason);
  });

  /** A retry would only repeat these. */
  it.each([
    "Authentication error [code: 10000]",
    "In order to use Durable Objects, you must switch to a paid plan",
    "Migration tag precondition failed; current tag is v3",
    "Version 503abc is not part of the deployment",
  ])("does not retry %j", (message) => {
    expect(transientReasonOf(message)).toBeUndefined();
  });
});

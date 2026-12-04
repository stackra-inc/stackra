/**
 * Stackra file contract:
 * Purpose: `STACKRA_DEV_SIGN_IN`, the console's development sign-in as `stackra dev` serves it: the URL fragment the
 *          one-time code travels in, the route the console posts it to, and the host names the route answers on (a
 *          loopback name only, so a page on another name that resolves to this machine cannot reach it).
 * Boundary: constant only. The fragment and the route are the console line's `DEV_SIGN_IN` (templates/console); a
 *           test holds the two copies equal.
 * Runtime: node
 * Governing contract: ADR 0515 (decision 5: one-time code on the loopback address only, never under `--tunnel`).
 */

/** The dev sign-in's fragment, route and accepted host names. */
export const STACKRA_DEV_SIGN_IN = Object.freeze({
  fragment: "stackra-dev-code",
  path: "/__stackra/dev/sign-in",
  hosts: Object.freeze(["localhost", "127.0.0.1", "[::1]"]),
} as const);

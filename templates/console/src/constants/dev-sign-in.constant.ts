/**
 * Stackra file contract:
 * Purpose: `DEV_SIGN_IN`, the development sign-in contract between `stackra dev` and the shell: the URL fragment key
 *          that carries the one-time code, the dev server path that trades it for a session token, and the session
 *          storage key the token is kept under for the tab.
 * Boundary: data only; `exchangeDevCode` reads it and the CLI's dev server answers the path. The code is in the
 *           fragment, so it never reaches a server log or a `Referer`; the exchange only runs on a loopback host.
 * Runtime: browser
 * Governing contract: ADR 0436 (amendment of 2026-12-04, decision 7); ADR 0515 (decision 5).
 */

/** The development sign-in contract. */
export const DEV_SIGN_IN = Object.freeze({
  /** The fragment key: `#stackra-dev-code=<code>`. */
  fragment: "stackra-dev-code",
  /** The dev server path the code is posted to. */
  path: "/__stackra/dev/sign-in",
  /** The session storage key of the token. */
  storageKey: "stackra.dev.session",
});

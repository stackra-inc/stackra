/**
 * Stackra file contract:
 * Purpose: `BffFlow`, one sign-in attempt as the BFF's sealed sign-in cookie holds it: the OIDC state, the nonce, the
 *          PKCE verifier of the BFF's own code exchange, the URL the attempt returns to, the native app's PKCE
 *          challenge when a native app started it (STA-3684), and when the cookie lapses.
 * Boundary: a type only; `BffService` parses the cookie through its own schema before any field is read, and hands
 *           the parsed attempt to its `completed` hook.
 * Runtime: node
 * Governing contract: ADR 0206 (decision 8); RFC 7636; STA-3684.
 */

/** One sign-in attempt. */
export interface BffFlow {
  /** The OIDC `state` the callback must answer with. */
  readonly state: string;

  /** The OIDC `nonce` the ID token must carry. */
  readonly nonce: string;

  /** The BFF's own PKCE verifier for the provider's code exchange. */
  readonly verifier: string;

  /** Where the attempt returns: an app URL, or the native app's verified link. */
  readonly returnTo: string;

  /** The native app's PKCE S256 challenge, set only for a native start (STA-3684). */
  readonly challenge?: string | undefined;

  /** When the sign-in cookie lapses, epoch milliseconds. */
  readonly exp: number;
}

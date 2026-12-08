/**
 * Stackra file contract:
 * Purpose: `NativeProviderSignIn`, what `signInWithProviderNatively` needs to reach the BFF's native handoff
 *          (STA-3684): the BFF mount, the app's verified https link, the provider's scope, the CSRF header name and the
 *          fetch.
 * Boundary: a type only. The link is app configuration and equals the server's `BffConfig.nativeCallbackUrl`.
 * Runtime: react-native
 * Governing contract: STA-3684.
 */

/** What the helper needs to reach the BFF. */
export interface NativeProviderSignIn {
  /** The BFF mount on the API origin: `https://api.acme.example/api/auth`. */
  readonly bff: string;

  /** The app's verified https link the BFF redirects to: `https://app.acme.example/auth/callback`. */
  readonly callbackUrl: string;

  /** The provider's scope (`externalSignIn(...)`'s), or none for the provider's own page. */
  readonly scope?: string | undefined;

  /** The CSRF header name the BFF's host checks (`IdentityConfig.csrfHeader`). */
  readonly csrfHeader?: string | undefined;

  /** The fetch to use; the app's global one by default, which keeps the session cookie. */
  readonly fetch?: typeof fetch | undefined;
}

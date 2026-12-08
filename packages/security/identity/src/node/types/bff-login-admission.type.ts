/**
 * Stackra file contract:
 * Purpose: `BffLoginAdmission`, what `BffService.admitLogin` answers for one sign-in start: `refused` (400, the surface
 *          never offers it), or admitted, with the native app's PKCE challenge to bind and a fixed return URL when the
 *          surface sets them.
 * Boundary: a type only. A fixed return URL is trusted configuration (the native verified link), never the request's.
 * Runtime: node
 * Governing contract: STA-3684; STA-3699.
 */

/** Refused, or admitted with what the start binds. */
export type BffLoginAdmission =
  | "refused"
  | {
      /** The native app's PKCE S256 challenge to bind to the attempt. */
      readonly challenge?: string | undefined;
      /** The return URL to use instead of the request's `returnTo`. */
      readonly returnTo?: string | undefined;
    };

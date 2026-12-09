/**
 * Stackra file contract:
 * Purpose: `SignInFailureReason`, why one BFF sign-in callback failed (STA-3966): the sign-in cookie is missing, the
 *          state does not match (a possible login CSRF), the provider answered an error or no code, the provider
 *          refused the code, the provider is unavailable, the ID token is unreadable or names another issuer,
 *          audience, expiry, nonce or no provider session, the surface refuses the token, or the verified session
 *          could not be handed over. `RETRYABLE_SIGN_IN_FAILURES` lists the reasons a user may simply try again.
 * Boundary: an `Enum.of` value plus the type of the same name. A reason is a low-cardinality code: it labels the
 *           `identity.sign_in.failed` counter and goes into the audit entry and the warn log; never a token, code,
 *           state or nonce value. The browser is never told which reason it was (only whether to try again).
 * Runtime: isomorphic
 * Governing contract: STA-3966; ADR 0206 (decision 8); ADR 0231 (snake_case machine codes); OpenID Connect Core
 *                     3.1.3.7.
 */
import { Enum } from "@stackra/contracts";

/** Why a BFF sign-in callback failed. */
export const SignInFailureReason = Enum.of({
  /** No readable sign-in cookie: absent, forged, or past its lifetime. */
  FlowMissing: "flow_missing",
  /** The callback's `state` is not the one the sign-in cookie sealed: a possible login CSRF. */
  StateMismatch: "state_mismatch",
  /** The provider answered an `error` (the user cancelled, or the provider denied the sign-in). */
  ProviderDenied: "provider_denied",
  /** The callback carries neither a code nor an error. */
  CodeMissing: "code_missing",
  /** The provider refused the code (a replay is `invalid_grant`) or answered without an ID token. */
  CodeRefused: "code_refused",
  /** The provider could not be reached, timed out or answered a server error: retryable. */
  ProviderUnavailable: "provider_unavailable",
  /** The ID token or its user claims could not be read. */
  TokenUnreadable: "token_unreadable",
  /** The ID token names another issuer. */
  IssuerMismatch: "issuer_mismatch",
  /** The ID token is not addressed to this client. */
  AudienceMismatch: "audience_mismatch",
  /** The ID token has no expiry or has expired. */
  Expired: "expired",
  /** The ID token's nonce is not the one the sign-in cookie sealed: a possible replay. */
  NonceMismatch: "nonce_mismatch",
  /** The ID token carries no provider session id, so it could not be signed out server-side. */
  SessionIdMissing: "session_id_missing",
  /** The surface does not take this token (the console: a sign-in method other than the emailed code). */
  SurfaceRefused: "surface_refused",
  /** The verified session could not be handed over (the cookie seal or the native code store failed): retryable. */
  CompletionFailed: "completion_failed",
});

/** One of the codes above. */
export type SignInFailureReason = Enum.Value<typeof SignInFailureReason>;

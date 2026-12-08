/**
 * Stackra file contract:
 * Purpose: `NativeSignInCode`, one native sign-in handoff as `NativeSignInCodes` keeps it (STA-3684): the one-time
 *          code's SHA-256, the native app's PKCE S256 challenge it is bound to, the verified session it hands over,
 *          when it lapses and when it was first claimed.
 * Boundary: a type only. The code itself is never stored, only its hash; the session holds the user and the provider
 *           session id, never a token. A driver keeps it no longer than `expiresAt` plus a short grace.
 * Runtime: isomorphic
 * Governing contract: STA-3684; RFC 7636 (S256); ADR 0206 (decision 8).
 */
import type { SessionUser } from "#contracts/types/session-user.type";

/** One native sign-in handoff. */
export interface NativeSignInCode {
  /** The base64url SHA-256 of the one-time code. */
  readonly codeHash: string;

  /** The native app's PKCE S256 challenge; the exchange's verifier must hash to it. */
  readonly challenge: string;

  /** The verified session the code hands over. */
  readonly session: { readonly user: SessionUser; readonly sid: string };

  /** When the code lapses. */
  readonly expiresAt: Date;

  /** When the code was first claimed; a second claim is a replay. */
  readonly usedAt?: Date | undefined;
}

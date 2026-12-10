/**
 * Stackra file contract:
 * Purpose: one entry of the `TURBO_CACHE_TOKENS` setting: a token known only by its SHA-256, with the role and the
 *          namespace the server binds to it. The Worker never holds these tokens in the clear (STA-3969).
 * Boundary: a type only; read-settings.ts parses and checks the entries, resolve-identity.ts matches a bearer.
 * Runtime: worker
 * Governing contract: ADR 0026 (amendment 2026-12-09: scoped tokens); ADR 0009 (secrets).
 */
import type { TurboCacheRole } from "./turbo-cache-role.interface";

/** A hashed token and its scope. */
export interface TurboCacheToken {
  /** A label for logs and reviews (`pr-ci`, `trusted-release`); never the token. */
  readonly name: string;
  /** SHA-256 of the token, 64 lower-case hex characters. */
  readonly sha256: string;
  /** What the token may do. */
  readonly role: TurboCacheRole;
  /** The namespace every key it reads or writes lives in (`pr`, `trusted`). */
  readonly namespace: string;
}

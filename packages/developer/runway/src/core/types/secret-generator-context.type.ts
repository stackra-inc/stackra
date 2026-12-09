/**
 * Stackra file contract:
 * Purpose: `SecretGeneratorContext`, what a generator may read: the runway environment and project (for a `literal`),
 *          a source of random bytes and the current time (for a `key-id`). A test passes fixed ones.
 * Boundary: type only. `random` must be a cryptographic source (`crypto.getRandomValues` by default).
 * Runtime: isomorphic
 * Governing contract: ADR 0525 (amendment of 2026-12-09); STA-3858.
 */

/** A generator's inputs besides the spec. */
export interface SecretGeneratorContext {
  /** The runway environment (`staging`). */
  readonly environment: string;
  /** The vault project's display name (`billing`). */
  readonly project: string;
  /** `bytes` cryptographically random bytes. */
  readonly random: (bytes: number) => Uint8Array;
  /** The current time. */
  readonly now: () => Date;
}

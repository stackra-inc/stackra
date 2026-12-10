/**
 * Stackra file contract:
 * Purpose: `SecretGenerator`, one entry of the `SECRET_GENERATORS` registry: the format it makes, a one-line
 *          description for listings, and the function that makes a value from a spec and a context.
 * Boundary: type only. `generate` returns the value to its caller, which writes it straight to the vault and drops it;
 *           a generator never logs, stores or returns it anywhere else. A key pair's public half comes back with it.
 * Runtime: isomorphic
 * Governing contract: ADR 0525 (amendments of 2026-12-09); STA-3858; STA-4008.
 */
import type { SecretFormat } from "#core/enums/secret-format.enum";
import type { GeneratedSecret } from "#core/types/generated-secret.type";
import type { SecretGeneratorContext } from "#core/types/secret-generator-context.type";
import type { VaultSecretSpec } from "#core/types/vault-secret-spec.type";

/** One generator: the format it makes, how it describes itself, and how it makes a value. */
export interface SecretGenerator {
  /** The format it makes. */
  readonly format: SecretFormat;
  /** What it makes, for a listing (`32 random bytes, base64url`); never a value. */
  readonly describe: (spec: VaultSecretSpec) => string;
  /**
   * Makes one value: a string, or a `GeneratedSecret` when the format has a public half too (a key pair). It may be
   * async, since Web Crypto derives a key pair's public half asynchronously.
   */
  readonly generate: (
    spec: VaultSecretSpec,
    context: SecretGeneratorContext,
  ) => string | GeneratedSecret | Promise<string | GeneratedSecret>;
}

/**
 * Stackra file contract:
 * Purpose: `VaultSecretSpec`, one secret the root runway's `vault.secrets` declares for an environment, resolved
 *          (`vaultLayoutOf`): its name, where the product's own vault holds it, and how the value comes to exist there:
 *          made by a generator (`generate`, with that format's options) or copied from the owning product's vault
 *          (`from`). A `platform`-scoped secret also lists the consumer folders it is copied into.
 * Boundary: type only; names, formats and options, never a value. Exactly one of `generate` and `from` is set (the
 *           schema refuses both and neither).
 * Runtime: isomorphic
 * Governing contract: ADR 0525 (amendment of 2026-12-09); STA-3858.
 */
import type { SecretFormat } from "#core/enums/secret-format.enum";
import type { VaultLocation } from "#core/types/vault-location.type";

/** One declared secret. */
export interface VaultSecretSpec {
  /** The secret's name, SCREAMING_SNAKE (`IDENTITY_LOGIN_DIRECTORY_KEY`). */
  readonly name: string;
  /**
   * Where the vault holds it: this product's project, or the `project` the entry names (a CI project such as
   * `ci-production`), in the layout's vault environment.
   */
  readonly location: VaultLocation;
  /** The generator's format, when this product makes the value. */
  readonly generate?: SecretFormat;
  /** Random bytes per key (`random-32`, `hmac-key`, `rotation-slot`, `key-set`); 32 when absent. */
  readonly bytes?: number;
  /** Characters of a `password`; 32 when absent. */
  readonly length?: number;
  /** Keys in a `key-set`; 1 when absent. */
  readonly count?: number;
  /** The template of a `literal`, over `{environment}` and `{project}`. */
  readonly value?: string;
  /** The prefix of a `public-id` (`scp`), 2 to 6 lower-case letters. */
  readonly prefix?: string;
  /**
   * `sha256`: after the run, print the value's SHA-256 (hex), never the value, so a reviewed file can pin a token by
   * its hash (the turbo cache's `TURBO_CACHE_TOKENS`, STA-3969).
   */
  readonly digest?: "sha256";
  /** The note stored beside the value in the vault: where it came from (never the value). */
  readonly comment?: string;
  /** `platform`: one owner product makes it and every consumer gets a copy; `product` (default): this product's own. */
  readonly scope: "product" | "platform";
  /** The consumer folders a `platform` secret is copied into, each in the same vault environment. */
  readonly consumers: readonly VaultLocation[];
  /** The owner's folder this product copies the value from, when another product makes it. */
  readonly from?: VaultLocation;
}

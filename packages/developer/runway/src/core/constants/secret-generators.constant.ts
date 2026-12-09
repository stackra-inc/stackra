/**
 * Stackra file contract:
 * Purpose: `SECRET_GENERATORS`, the registry of secret generators by `SecretFormat` (STA-3858): what each format makes,
 *          as the reader in Stackra parses it:
 *          - `random-32`, `hmac-key`, `rotation-slot`: `bytes` (32) random bytes, base64url without padding (43
 *            characters), what `BffService` hashes into its cookie key and `VisitorOptions.signingKey` takes;
 *          - `key-set`: `count` such keys, comma-separated, newest first (`edgeSigningKeysOf`);
 *          - `key-id`: `k<YYYY>-<MM>` of the current month in UTC (`LoginDirectoryKey.kid`);
 *          - `password`: `length` (32) letters and digits, drawn without modulo bias (a server master key needs exactly
 *            32 characters, a database password must survive a URL);
 *          - `tenant-root-keys`: `r1:<32 random bytes, base64url>`, the first version of `@stackra/tenancy`'s root key
 *            ring (`parseTenantRootKeys`), made once and never regenerated;
 *          - `literal`: `value` with `{environment}` and `{project}` replaced (configuration such as `STACKRA_ENVIRONMENT`).
 *          Adding a format is one enum case and one entry here.
 * Boundary: each generator answers its value to the caller only, which writes it to the vault and drops it; nothing
 *           here logs, stores or caches a value. Randomness comes from `context.random` (a cryptographic source).
 * Runtime: isomorphic
 * Governing contract: ADR 0525 (amendment of 2026-12-09); ADR 0173; ADR 0437 (decision 4: edge keys); ADR 0451
 *                     (decision 6: the login directory key); ADR 0188 (amendment of 2026-12-08: the tenant root
 *                     key ring); STA-3858.
 */
import { VAULT_DEFAULTS } from "#core/constants/vault-defaults.constant";
import { SecretFormat } from "#core/enums/secret-format.enum";
import type { SecretGenerator } from "#core/types/secret-generator.type";
import type { SecretGeneratorContext } from "#core/types/secret-generator-context.type";
import type { VaultSecretSpec } from "#core/types/vault-secret-spec.type";

/** The 62 characters a password is drawn from. */
const ALPHANUMERIC = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";

/** The largest multiple of 62 a byte can hold (248): a byte at or above it is redrawn, so no character is favoured. */
const UNBIASED_LIMIT = 256 - (256 % ALPHANUMERIC.length);

/** `bytes` as base64url without padding; isomorphic (`btoa` exists in Node and in Workers). */
function base64url(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCodePoint(byte);
  return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
}

/** One random key of the spec's size. */
function randomKey(spec: VaultSecretSpec, context: SecretGeneratorContext): string {
  return base64url(context.random(spec.bytes ?? VAULT_DEFAULTS.bytes));
}

/** A one-line description of a random key of the spec's size. */
const randomDescription = (spec: VaultSecretSpec): string =>
  `${spec.bytes ?? VAULT_DEFAULTS.bytes} random bytes, base64url`;

/** The generators, one per format. */
export const SECRET_GENERATORS: Readonly<Record<SecretFormat, SecretGenerator>> = Object.freeze({
  [SecretFormat.Random32]: {
    format: SecretFormat.Random32,
    describe: randomDescription,
    generate: randomKey,
  },
  [SecretFormat.HmacKey]: {
    format: SecretFormat.HmacKey,
    describe: (spec) => `HMAC-SHA-256 key, ${randomDescription(spec)}`,
    generate: randomKey,
  },
  [SecretFormat.RotationSlot]: {
    format: SecretFormat.RotationSlot,
    describe: (spec) =>
      `rotation slot, an independent key that never signed anything, ${randomDescription(spec)}`,
    generate: randomKey,
  },
  [SecretFormat.KeySet]: {
    format: SecretFormat.KeySet,
    describe: (spec) =>
      `${spec.count ?? VAULT_DEFAULTS.keyCount} key(s) of ${randomDescription(spec)}, comma-separated, newest first`,
    generate: (spec, context) =>
      Array.from({ length: spec.count ?? VAULT_DEFAULTS.keyCount }, () =>
        randomKey(spec, context),
      ).join(","),
  },
  [SecretFormat.KeyId]: {
    format: SecretFormat.KeyId,
    describe: () => "key id of the current month, k<YYYY>-<MM>",
    generate: (_spec, context) => {
      const now = context.now();
      return `k${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, "0")}`;
    },
  },
  [SecretFormat.Password]: {
    format: SecretFormat.Password,
    describe: (spec) => `${spec.length ?? VAULT_DEFAULTS.passwordLength} letters and digits`,
    generate: (spec, context) => {
      const length = spec.length ?? VAULT_DEFAULTS.passwordLength;
      let password = "";
      // Draw in batches; a byte at or above the limit is dropped, so every character is equally likely.
      while (password.length < length)
        for (const byte of context.random(length * 2)) {
          if (byte >= UNBIASED_LIMIT || password.length >= length) continue;
          password += ALPHANUMERIC.charAt(byte % ALPHANUMERIC.length);
        }
      return password;
    },
  },
  [SecretFormat.RootKeyRing]: {
    format: SecretFormat.RootKeyRing,
    describe: () => "tenant root key ring, r1:<32 random bytes, base64url>",
    // Always 32 bytes: the ring's AES-256 wrapping key; `bytes` is refused for this format by the vault schema.
    generate: (_spec, context) => `r1:${base64url(context.random(32))}`,
  },
  [SecretFormat.Literal]: {
    format: SecretFormat.Literal,
    describe: () => "configured value (not a secret)",
    generate: (spec, context) =>
      (spec.value ?? "")
        .replaceAll("{environment}", context.environment)
        .replaceAll("{project}", context.project),
  },
});

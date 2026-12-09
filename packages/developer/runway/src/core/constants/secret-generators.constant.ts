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
 *          - `ed25519-key-pair`: an Ed25519 private key as PKCS#8 DER, base64url (`Ed25519EventSignerDriver` of
 *            `@stackra/outbox` imports it), and its public half, the raw 32-byte key as base64url (what a producer's
 *            `events.keys[].publicKey` lists and `ContractInboxVerifierDriver` imports); both are made from one draw of
 *            32 random bytes (the RFC 8410 seed), the public half derived by Web Crypto, so they always match;
 *          - `public-id`: `<prefix>_` and the 26 Crockford base32 characters of a UUIDv7 of now, as `mintPublicId`
 *            makes (`scp_…` for `STACKRA_COMMAND_AUDIT_SCOPE`);
 *          - `literal`: `value` with `{environment}` and `{project}` replaced (configuration such as `STACKRA_ENVIRONMENT`).
 *          Adding a format is one enum case and one entry here.
 * Boundary: each generator answers its value to the caller only, which writes it to the vault and drops it; nothing
 *           here logs, stores or caches a value. Randomness comes from `context.random` (a cryptographic source).
 * Runtime: isomorphic
 * Governing contract: ADR 0525 (amendment of 2026-12-09); ADR 0173; ADR 0437 (decision 4: edge keys); ADR 0451
 *                     (decision 6: the login directory key); ADR 0188 (amendment of 2026-12-08: the tenant root
 *                     key ring); ADR 0511 (decision 16: the events signing key); ADR 0135 (public ids); STA-3858;
 *                     STA-4008.
 */
import { VAULT_DEFAULTS } from "#core/constants/vault-defaults.constant";
import { SecretFormat } from "#core/enums/secret-format.enum";
import { ed25519PublicKeyOf } from "#core/functions/ed25519-public-key-of.function";
import type { GeneratedSecret } from "#core/types/generated-secret.type";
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

/**
 * The fixed PKCS#8 header of an Ed25519 private key (RFC 8410 section 7): SEQUENCE, version 0, the id-Ed25519
 * algorithm (1.3.101.112), then an OCTET STRING holding the 32-byte seed as an OCTET STRING.
 */
const ED25519_PKCS8_HEADER = Uint8Array.from([
  0x30, 0x2e, 0x02, 0x01, 0x00, 0x30, 0x05, 0x06, 0x03, 0x2b, 0x65, 0x70, 0x04, 0x22, 0x04, 0x20,
]);

/** Crockford's base32 alphabet, lowercase (no i, l, o or u), as `mintPublicId` writes an id. */
const CROCKFORD = "0123456789abcdefghjkmnpqrstvwxyz";

/**
 * An Ed25519 key pair from 32 random bytes: the PKCS#8 private key, and the public half Web Crypto derives from it
 * (`ed25519PublicKeyOf`: the JWK `x` member is the raw public key, base64url).
 */
async function ed25519KeyPair(context: SecretGeneratorContext): Promise<GeneratedSecret> {
  const pkcs8 = new Uint8Array(ED25519_PKCS8_HEADER.length + 32);
  pkcs8.set(ED25519_PKCS8_HEADER);
  pkcs8.set(context.random(32), ED25519_PKCS8_HEADER.length);
  return { value: base64url(pkcs8), publicKey: await ed25519PublicKeyOf(pkcs8) };
}

/**
 * A public id of `prefix` at `now`: UUIDv7 (RFC 9562: 48-bit milliseconds, version 7, 74 random bits, variant 10)
 * in 26 Crockford base32 characters, the form `mintPublicId` of `@stackra/contracts` makes, so `isPublicId` accepts it.
 */
function publicIdOf(prefix: string, context: SecretGeneratorContext): string {
  let random = 0n;
  for (const byte of context.random(10)) random = (random << 8n) | BigInt(byte);
  random >>= 6n; // 80 drawn bits, 74 kept
  let value =
    (BigInt(context.now().getTime()) << 80n) |
    (7n << 76n) |
    ((random >> 62n) << 64n) |
    (2n << 62n) |
    (random & ((1n << 62n) - 1n));
  let body = "";
  for (let index = 0; index < 26; index++) {
    body = CROCKFORD.charAt(Number(value & 31n)) + body;
    value >>= 5n;
  }
  return `${prefix}_${body}`;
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
  [SecretFormat.Ed25519KeyPair]: {
    format: SecretFormat.Ed25519KeyPair,
    describe: () =>
      "Ed25519 key pair, PKCS#8 base64url; public half (raw, base64url) stored as <NAME>_PUBLIC_KEY",
    // Always 32 bytes: the RFC 8410 seed; `bytes` is refused for this format by the vault schema.
    generate: (_spec, context) => ed25519KeyPair(context),
  },
  [SecretFormat.PublicId]: {
    format: SecretFormat.PublicId,
    describe: (spec) => `public id ${spec.prefix ?? "?"}_<26 base32>`,
    // The schema requires `prefix` for this format; a spec built by hand without one is refused here.
    generate: (spec, context) => {
      if (spec.prefix === undefined) throw new Error(`${spec.name}: a public-id needs its prefix`);
      return publicIdOf(spec.prefix, context);
    },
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

/**
 * Stackra file contract:
 * Purpose: `SecretFormat`, the formats a generated vault secret can take (`vault.secrets.<NAME>.generate` in the root
 *          `runway.yaml`, STA-3858): each names one entry of `SECRET_GENERATORS`, which makes the value once, when the
 *          vault does not hold the name yet.
 * Boundary: an `Enum.of` value plus the type of the same name; a code is a name, never a value. What each format makes
 *           is decided once, in `SECRET_GENERATORS`, never per caller.
 * Runtime: isomorphic
 * Governing contract: ADR 0525 (amendments of 2026-12-09: Runway provisions the vault; key pairs and public ids);
 *                     ADR 0231 (Enum.of); STA-3858; STA-4008.
 */
import { Enum } from "@stackra/contracts";

/** One case per generator format. */
export const SecretFormat = Enum.of({
  /** 32 random bytes (or `bytes`), base64url without padding: a cookie seal or any opaque key (43 characters). */
  Random32: "random-32",
  /** An HMAC-SHA-256 key: 32 random bytes (or `bytes`), base64url without padding. */
  HmacKey: "hmac-key",
  /**
   * A rotation slot (`*_PREVIOUS`): an independent random key that never signed anything. Stackra reads an empty
   * value as "no previous key", but a Worker refuses an empty Secrets Store binding at boot, so the slot holds one.
   */
  RotationSlot: "rotation-slot",
  /** A key set: `count` random keys, comma-separated, newest first, as `edgeSigningKeysOf` reads one. */
  KeySet: "key-set",
  /** A key id for the month the value is made in, `k<YYYY>-<MM>` (`k2026-12`), as `LoginDirectoryKey.kid` takes. */
  KeyId: "key-id",
  /** A password of `length` letters and digits (32 by default): a server master key or a database password. */
  Password: "password",
  /**
   * The tenant root key ring of `@stackra/tenancy`'s `secret` KeyProvider (ADR 0188, amendment of 2026-12-08):
   * `r1:<32 random bytes, base64url>`, the form `parseTenantRootKeys` reads. Made once: a new value would orphan every
   * tenant data key the old one wrapped, so a later version is added by rotation, never by regenerating.
   */
  RootKeyRing: "tenant-root-keys",
  /**
   * An Ed25519 key pair (STA-4008), as `@stackra/outbox`'s `Ed25519EventSignerDriver` reads one: the secret is the
   * private key as PKCS#8 DER, base64url; the public half (the raw 32-byte key, base64url, what a producer's
   * `events.keys[].publicKey` lists) is stored beside it as `<NAME>_PUBLIC_KEY` and printed, since it is public.
   */
  Ed25519KeyPair: "ed25519-key-pair",
  /**
   * A public id (STA-4008): `prefix`, `_`, and the 26 lowercase Crockford base32 characters of a UUIDv7, the form
   * `mintPublicId` of `@stackra/contracts` makes (`scp_01jab3k4m5n6p7q8r9s0t1v2w3`). Configuration, not a secret: the id
   * a deployment names before the row exists, such as `STACKRA_COMMAND_AUDIT_SCOPE`.
   */
  PublicId: "public-id",
  /** A configured value, not a secret: `value` with `{environment}` and `{project}` replaced (`STACKRA_ENVIRONMENT`). */
  Literal: "literal",
});

/** One of the codes above. */
export type SecretFormat = Enum.Value<typeof SecretFormat>;

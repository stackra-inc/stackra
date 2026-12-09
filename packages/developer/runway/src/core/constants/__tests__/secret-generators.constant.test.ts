/**
 * Stackra file contract:
 * Purpose: unit tests of `SECRET_GENERATORS` and `generateSecret` (STA-3858): every `SecretFormat` has a generator;
 *          random keys are base64url without padding of the asked size (43 characters for 32 bytes); a key set holds
 *          `count` keys, comma-separated; a key id names the month in UTC; a password has the asked length, letters and
 *          digits only, and skips the bytes that would bias it; a literal fills `{environment}` and `{project}`; the
 *          default context draws fresh randomness each time; a copied secret has no generator; an Ed25519 key pair's
 *          halves match and sign and verify as the events relay imports them; a public id has the `mintPublicId` form
 *          (STA-4008).
 * Boundary: test only; fixed randomness and time, so no real secret is ever made here, and no value is printed.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0525 (amendments of 2026-12-09); STA-3858; STA-4008.
 */
import { Enum } from "@stackra/contracts";
import { describe, expect, it } from "@stackra/testing";

import { SECRET_GENERATORS } from "#core/constants/secret-generators.constant";
import { SecretFormat } from "#core/enums/secret-format.enum";
import { RunwayUnresolvedError } from "#core/errors/runway-unresolved.error";
import { defaultGeneratorContext } from "#core/functions/default-generator-context.function";
import { ed25519PublicKeyOf } from "#core/functions/ed25519-public-key-of.function";
import { generateSecret } from "#core/functions/generate-secret.function";
import type { SecretGeneratorContext } from "#core/types/secret-generator-context.type";
import type { VaultSecretSpec } from "#core/types/vault-secret-spec.type";

/** A spec of `format` with `extra` options. */
const spec = (
  format: SecretFormat | undefined,
  extra: Partial<VaultSecretSpec> = {},
): VaultSecretSpec => ({
  name: "KEY",
  location: { project: "billing", environment: "staging", path: "/runtime" },
  ...(format === undefined ? {} : { generate: format }),
  scope: "product",
  consumers: [],
  ...extra,
});

/** The value `generateSecret` makes for `entry`. */
const gen = async (entry: VaultSecretSpec, context: SecretGeneratorContext): Promise<string> =>
  (await generateSecret(entry, context)).value;

/** A context whose bytes count up from `start` (wrapping at 256), on 9 Dec 2026. */
const counting = (start = 0): SecretGeneratorContext => {
  let next = start;
  return {
    environment: "staging",
    project: "billing",
    random: (bytes) => Uint8Array.from({ length: bytes }, () => next++ % 256),
    now: () => new Date("2026-12-09T23:30:00Z"),
  };
};

describe("SECRET_GENERATORS", () => {
  it("has a generator for every format", () => {
    for (const format of Enum.values(SecretFormat))
      expect(SECRET_GENERATORS[format].format).toBe(format);
  });

  it("makes random keys as base64url without padding, of the asked size", async () => {
    for (const format of [SecretFormat.Random32, SecretFormat.HmacKey, SecretFormat.RotationSlot]) {
      const value = await gen(spec(format), counting());
      expect(value).toMatch(/^[A-Za-z0-9_-]{43}$/);
    }
    expect(await gen(spec(SecretFormat.HmacKey, { bytes: 64 }), counting())).toMatch(
      /^[A-Za-z0-9_-]{86}$/,
    );
    // Bytes 0xfb 0xff encode to "-_" in base64url, never "+/".
    expect(await gen(spec(SecretFormat.Random32, { bytes: 16 }), counting(240))).not.toMatch(
      /[+/=]/,
    );
  });

  it("makes a key set of count keys, comma-separated, each different", async () => {
    const keys = (await gen(spec(SecretFormat.KeySet, { count: 3 }), counting())).split(",");
    expect(keys).toHaveLength(3);
    expect(new Set(keys).size).toBe(3);
    expect((await gen(spec(SecretFormat.KeySet), counting())).split(",")).toHaveLength(1);
  });

  it("names the current month in UTC as a key id", async () => {
    expect(await gen(spec(SecretFormat.KeyId), counting())).toBe("k2026-12");
  });

  it("makes a password of the asked length from letters and digits, skipping biased bytes", async () => {
    const password = await gen(spec(SecretFormat.Password), counting());
    expect(password).toMatch(/^[A-Za-z0-9]{32}$/);
    expect(await gen(spec(SecretFormat.Password, { length: 20 }), counting())).toHaveLength(20);
    // Bytes from 248 up are skipped: a run starting there begins with byte 0 ("A"), not byte 248 % 62.
    expect((await gen(spec(SecretFormat.Password, { length: 16 }), counting(248))).charAt(0)).toBe(
      "A",
    );
  });

  it("fills a literal's environment and project", async () => {
    expect(
      await gen(spec(SecretFormat.Literal, { value: "{project}-{environment}" }), counting()),
    ).toBe("billing-staging");
  });

  it("draws fresh randomness in the default context", async () => {
    const context = defaultGeneratorContext("staging", "billing");
    expect(await gen(spec(SecretFormat.HmacKey), context)).not.toBe(
      await gen(spec(SecretFormat.HmacKey), context),
    );
  });

  it("has no generator for a copied secret", async () => {
    await expect(
      generateSecret(
        spec(undefined, { from: { project: "os", environment: "staging", path: "/runtime" } }),
        counting(),
      ),
    ).rejects.toThrow(RunwayUnresolvedError);
  });
  it("makes a tenant root key ring as r1 and 32 bytes of base64url (ADR 0188)", async () => {
    const generator = SECRET_GENERATORS["tenant-root-keys"];
    const value = await generator.generate(
      {
        name: "STACKRA_TENANT_ROOT_KEYS",
        location: { project: "a", environment: "staging", path: "/runtime" },
        scope: "product",
        consumers: [],
      },
      {
        environment: "staging",
        project: "a",
        random: (bytes) => new Uint8Array(bytes).fill(7),
        now: () => new Date(0),
      },
    );
    expect(typeof value).toBe("string");
    const ring = String(value);
    expect(ring).toMatch(/^r1:[A-Za-z0-9_-]{43}$/);
    expect(Buffer.from(ring.slice(3), "base64url")).toHaveLength(32);
  });
  it("makes an Ed25519 key pair whose halves match and sign and verify (STA-4008)", async () => {
    const made = await generateSecret(spec(SecretFormat.Ed25519KeyPair), counting());
    // PKCS#8 of an Ed25519 key: 48 bytes, base64url; the public half: the raw 32-byte key, base64url.
    expect(made.value).toMatch(/^[A-Za-z0-9_-]{64}$/);
    expect(made.publicKey).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(await ed25519PublicKeyOf(made.value)).toBe(made.publicKey);
    // What Ed25519EventSignerDriver and ContractInboxVerifierDriver import: pkcs8 to sign, raw to verify.
    const signer = await crypto.subtle.importKey(
      "pkcs8",
      Buffer.from(made.value, "base64url"),
      "Ed25519",
      false,
      ["sign"],
    );
    const verifier = await crypto.subtle.importKey(
      "raw",
      Buffer.from(made.publicKey ?? "", "base64url"),
      "Ed25519",
      false,
      ["verify"],
    );
    const body = new TextEncoder().encode("dlv_1.1765324800.{}");
    const signature = await crypto.subtle.sign("Ed25519", signer, body);
    expect(await crypto.subtle.verify("Ed25519", verifier, signature, body)).toBe(true);
    // A different draw makes a different pair.
    expect(
      (await generateSecret(spec(SecretFormat.Ed25519KeyPair), counting(9))).publicKey,
    ).not.toBe(made.publicKey);
  });

  it("refuses a value that is no Ed25519 PKCS#8 key without echoing it", async () => {
    await expect(ed25519PublicKeyOf("not a key!")).rejects.toThrow(/^not a base64url/);
    await expect(ed25519PublicKeyOf("AAAA")).rejects.toThrow("not a PKCS#8 Ed25519 key");
  });

  it("makes a public id with its prefix, in the form mintPublicId makes (STA-4008)", async () => {
    const id = await gen(spec(SecretFormat.PublicId, { prefix: "scp" }), counting());
    expect(id).toMatch(/^scp_[0-9abcdefghjkmnpqrstvwxyz]{26}$/);
    // The form @stackra/access-log's commandAuditScope schema takes.
    expect(id).toMatch(/^scp_[0-9a-z]{26}$/);
    // A UUIDv7 of the context's time: the first 10 characters encode the milliseconds, so ids sort by time.
    const later = await gen(spec(SecretFormat.PublicId, { prefix: "scp" }), {
      ...counting(),
      now: () => new Date("2027-01-01T00:00:00Z"),
    });
    expect(later > id).toBe(true);
    await expect(gen(spec(SecretFormat.PublicId), counting())).rejects.toThrow("needs its prefix");
  });

  it("answers a plain string as a GeneratedSecret with no public half", async () => {
    expect(
      (await generateSecret(spec(SecretFormat.HmacKey), counting())).publicKey,
    ).toBeUndefined();
  });
});

/**
 * Stackra file contract:
 * Purpose: unit tests of `SECRET_GENERATORS` and `generateSecret` (STA-3858): every `SecretFormat` has a generator;
 *          random keys are base64url without padding of the asked size (43 characters for 32 bytes); a key set holds
 *          `count` keys, comma-separated; a key id names the month in UTC; a password has the asked length, letters and
 *          digits only, and skips the bytes that would bias it; a literal fills `{environment}` and `{project}`; the
 *          default context draws fresh randomness each time; a copied secret has no generator.
 * Boundary: test only; fixed randomness and time, so no real secret is ever made here, and no value is printed.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0525 (amendment of 2026-12-09); STA-3858.
 */
import { Enum } from "@stackra/contracts";
import { describe, expect, it } from "@stackra/testing";

import { SECRET_GENERATORS } from "#core/constants/secret-generators.constant";
import { SecretFormat } from "#core/enums/secret-format.enum";
import { RunwayUnresolvedError } from "#core/errors/runway-unresolved.error";
import { defaultGeneratorContext } from "#core/functions/default-generator-context.function";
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

  it("makes random keys as base64url without padding, of the asked size", () => {
    for (const format of [SecretFormat.Random32, SecretFormat.HmacKey, SecretFormat.RotationSlot]) {
      const value = generateSecret(spec(format), counting());
      expect(value).toMatch(/^[A-Za-z0-9_-]{43}$/);
    }
    expect(generateSecret(spec(SecretFormat.HmacKey, { bytes: 64 }), counting())).toMatch(
      /^[A-Za-z0-9_-]{86}$/,
    );
    // Bytes 0xfb 0xff encode to "-_" in base64url, never "+/".
    expect(generateSecret(spec(SecretFormat.Random32, { bytes: 16 }), counting(240))).not.toMatch(
      /[+/=]/,
    );
  });

  it("makes a key set of count keys, comma-separated, each different", () => {
    const keys = generateSecret(spec(SecretFormat.KeySet, { count: 3 }), counting()).split(",");
    expect(keys).toHaveLength(3);
    expect(new Set(keys).size).toBe(3);
    expect(generateSecret(spec(SecretFormat.KeySet), counting()).split(",")).toHaveLength(1);
  });

  it("names the current month in UTC as a key id", () => {
    expect(generateSecret(spec(SecretFormat.KeyId), counting())).toBe("k2026-12");
  });

  it("makes a password of the asked length from letters and digits, skipping biased bytes", () => {
    const password = generateSecret(spec(SecretFormat.Password), counting());
    expect(password).toMatch(/^[A-Za-z0-9]{32}$/);
    expect(generateSecret(spec(SecretFormat.Password, { length: 20 }), counting())).toHaveLength(
      20,
    );
    // Bytes from 248 up are skipped: a run starting there begins with byte 0 ("A"), not byte 248 % 62.
    expect(
      generateSecret(spec(SecretFormat.Password, { length: 16 }), counting(248)).charAt(0),
    ).toBe("A");
  });

  it("fills a literal's environment and project", () => {
    expect(
      generateSecret(spec(SecretFormat.Literal, { value: "{project}-{environment}" }), counting()),
    ).toBe("billing-staging");
  });

  it("draws fresh randomness in the default context", () => {
    const context = defaultGeneratorContext("staging", "billing");
    expect(generateSecret(spec(SecretFormat.HmacKey), context)).not.toBe(
      generateSecret(spec(SecretFormat.HmacKey), context),
    );
  });

  it("has no generator for a copied secret", () => {
    expect(() =>
      generateSecret(
        spec(undefined, { from: { project: "os", environment: "staging", path: "/runtime" } }),
        counting(),
      ),
    ).toThrow(RunwayUnresolvedError);
  });
  it("makes a tenant root key ring as r1 and 32 bytes of base64url (ADR 0188)", () => {
    const generator = SECRET_GENERATORS["tenant-root-keys"];
    const value = generator.generate(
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
    expect(value).toMatch(/^r1:[A-Za-z0-9_-]{43}$/);
    expect(Buffer.from(value.slice(3), "base64url")).toHaveLength(32);
  });
});

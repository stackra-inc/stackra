/**
 * Stackra file contract:
 * Purpose: unit tests of `importTenantRootKeys`: one version or several in any order and separator, the highest current;
 *          each version imported non-extractable for `wrapKey` and `unwrapKey` only; and the refusals of an unset or
 *          blank value, a malformed entry, a version out of range, a repeated version and a key that is not 32 bytes,
 *          each naming the secret and, at most, a label or position, never the value.
 * Boundary: test only; random keys per run.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0188 (amendment of 2026-12-08); ADR 0173.
 */
import { describe, expect, it } from "@stackra/testing";

import { encodeBase64url } from "#core/functions/encode-base64url.function";
import { importTenantRootKeys } from "#core/functions/import-tenant-root-keys.function";

const NAME = "STACKRA_TENANT_ROOT_KEYS";

/** 32 random bytes, base64url. */
const key = (): string => encodeBase64url(crypto.getRandomValues(new Uint8Array(32)));

describe(importTenantRootKeys, () => {
  it("imports every version, the highest current whatever the order, each for key wrapping only", async () => {
    const ring = await importTenantRootKeys(` r1:${key()},\n r3:${key()}  r2:${key()} `, NAME);
    expect(ring.current.label).toBe("r3");
    expect(ring.current.version).toBe(3);
    expect([...ring.versions.keys()]).toEqual(["r1", "r3", "r2"]);
    expect(ring.current.key.extractable).toBe(false);
    expect([...ring.current.key.usages].sort()).toEqual(["unwrapKey", "wrapKey"]);
    expect((await importTenantRootKeys(`r1:${key()}`, NAME)).current.label).toBe("r1");
  });

  it("refuses an unset or blank value, naming the secret", async () => {
    await expect(importTenantRootKeys(undefined, NAME)).rejects.toThrow(
      `The tenant root key secret ${NAME} is not set`,
    );
    await expect(importTenantRootKeys(" ,\n", NAME)).rejects.toThrow(/is not set/);
  });

  it("refuses a malformed entry, a version out of range and a repeated version, without echoing a key", async () => {
    const secret = key();
    for (const [value, message] of [
      [secret, `Entry 1 of the tenant root key secret ${NAME} is not r<version>:<base64url>`],
      [
        `r1:${key()},k2:${secret}`,
        `Entry 2 of the tenant root key secret ${NAME} is not r<version>:<base64url>`,
      ],
      [
        `r0:${secret}`,
        `Entry 1 of the tenant root key secret ${NAME} is not r<version>:<base64url>`,
      ],
      [
        `r10000:${secret}`,
        `Entry 1 of the tenant root key secret ${NAME} is not r<version>:<base64url>`,
      ],
      [
        `r1:${secret}=`,
        `Entry 1 of the tenant root key secret ${NAME} is not r<version>:<base64url>`,
      ],
      [`r2:${key()},r2:${secret}`, `The tenant root key secret ${NAME} lists r2 twice`],
    ] as const) {
      // oxlint-disable-next-line no-await-in-loop -- one case after the other, each its own refusal
      const refused = await importTenantRootKeys(value, NAME).catch((error: unknown) => error);
      expect(refused).toBeInstanceOf(RangeError);
      expect((refused as Error).message).toBe(message);
      expect((refused as Error).message).not.toContain(secret);
    }
  });

  it("refuses a key that is not 32 bytes", async () => {
    for (const bytes of [16, 31, 33, 64])
      // oxlint-disable-next-line no-await-in-loop -- one case after the other, each its own refusal
      await expect(
        importTenantRootKeys(`r1:${encodeBase64url(new Uint8Array(bytes).fill(1))}`, NAME),
      ).rejects.toThrow(
        `Root key r1 of the tenant root key secret ${NAME} is not 32 bytes of base64url`,
      );
  });
});

/**
 * Stackra file contract:
 * Purpose: unit tests of `unwrapTenantDataKey`: a wrapped key opens only for the tenant, key id and root version it was
 *          wrapped for (the additional data), so a form copied to another tenant or key id, relabelled to another root
 *          version, or with one byte changed is refused; a form of another driver, a root version the keyring lacks and
 *          a malformed form are refused; no refusal echoes the form.
 * Boundary: test only; random keys per run.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0188 (amendment of 2026-12-08); ADR 0173.
 */
import { describe, expect, it } from "@stackra/testing";

import { decodeBase64url } from "#core/functions/decode-base64url.function";
import { encodeBase64url } from "#core/functions/encode-base64url.function";
import { importTenantRootKeys } from "#core/functions/import-tenant-root-keys.function";
import { unwrapTenantDataKey } from "#core/functions/unwrap-tenant-data-key.function";
import { wrapTenantDataKey } from "#core/functions/wrap-tenant-data-key.function";

const TENANT_A = "scp_01j9z3k4m5n6p7q8r9s0t1v2a1";
const TENANT_B = "scp_01j9z3k4m5n6p7q8r9s0t1v2b1";

/** One random root version entry. */
const entry = (label: string): string =>
  `${label}:${encodeBase64url(crypto.getRandomValues(new Uint8Array(32)))}`;

/** The refusal message of `work`. */
const refusal = async (work: Promise<unknown>): Promise<string> => {
  const refused = await work.catch((error: unknown) => error);
  expect(refused).toBeInstanceOf(RangeError);
  return (refused as Error).message;
};

describe(unwrapTenantDataKey, () => {
  it("opens only for the tenant, key id and root version the key was wrapped for", async () => {
    const keys = await importTenantRootKeys(`${entry("r1")},${entry("r2")}`, "K");
    const r1 = keys.versions.get("r1");
    if (r1 === undefined) throw new Error("r1 missing");
    const wrapped = await wrapTenantDataKey(
      r1,
      TENANT_A,
      "k1",
      crypto.getRandomValues(new Uint8Array(32)),
    );
    const copied =
      "Data key k1 does not unwrap under root key r1 for this tenant: it was changed, or copied from another tenant or key";
    expect(await refusal(unwrapTenantDataKey(keys, TENANT_B, "k1", wrapped))).toBe(copied);
    expect(await refusal(unwrapTenantDataKey(keys, TENANT_A, "k2", wrapped))).toBe(
      copied.replace("Data key k1", "Data key k2"),
    );
    // relabelled to r2: r2 does not open what r1 wrapped, and the label is in the additional data besides
    expect(
      await refusal(unwrapTenantDataKey(keys, TENANT_A, "k1", wrapped.replace(".r1.", ".r2."))),
    ).toBe(copied.replace("root key r1", "root key r2"));
    // one byte of the body changed
    const [tag, root, nonce, body = ""] = wrapped.split(".");
    const bytes = decodeBase64url(body) ?? new Uint8Array();
    bytes[0] = (bytes[0] ?? 0) ^ 1;
    const tampered = [tag, root, nonce, encodeBase64url(bytes)].join(".");
    expect(await refusal(unwrapTenantDataKey(keys, TENANT_A, "k1", tampered))).toBe(copied);
  });

  it("refuses another driver's form, a root version the keyring lacks and a malformed form, never echoing it", async () => {
    const keys = await importTenantRootKeys(entry("r2"), "K");
    const kms = "AQICAHh0ZXN0LWttcy1jaXBoZXJ0ZXh0";
    expect(await refusal(unwrapTenantDataKey(keys, TENANT_A, "k1", kms))).toBe(
      "Data key k1 is not wrapped by a tenant root key (sk1)",
    );
    expect(
      await refusal(unwrapTenantDataKey(keys, TENANT_A, "k1", "sk1.r1.AAAAAAAAAAAAAAAA.AAAA")),
    ).toBe(
      "Data key k1 is wrapped by root key r1, which the tenant root key secret no longer holds",
    );
    const short = "sk1.r2.AAAA.AAAAAAAA";
    const message = await refusal(unwrapTenantDataKey(keys, TENANT_A, "k1", short));
    expect(message).toBe("Data key k1 has a malformed wrapped form");
    expect(message).not.toContain(short);
  });
});

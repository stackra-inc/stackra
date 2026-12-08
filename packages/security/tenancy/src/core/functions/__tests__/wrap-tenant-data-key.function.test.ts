/**
 * Stackra file contract:
 * Purpose: unit tests of `wrapTenantDataKey`: the stored form is `sk1.<root>.<nonce>.<ciphertext>` with a 12-byte
 *          nonce and a 48-byte body (32 key bytes and a 16-byte tag), a fresh nonce per wrap so the same key never wraps
 *          to the same form, it round-trips through `unwrapTenantDataKey`, never holds the key's bytes, and refuses a
 *          key that is not 32 bytes.
 * Boundary: test only; random keys per run.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0188 (amendment of 2026-12-08).
 */
import { describe, expect, it } from "@stackra/testing";

import { decodeBase64url } from "#core/functions/decode-base64url.function";
import { encodeBase64url } from "#core/functions/encode-base64url.function";
import { importTenantRootKeys } from "#core/functions/import-tenant-root-keys.function";
import { unwrapTenantDataKey } from "#core/functions/unwrap-tenant-data-key.function";
import { wrapTenantDataKey } from "#core/functions/wrap-tenant-data-key.function";

const TENANT = "scp_01j9z3k4m5n6p7q8r9s0t1v2a1";

/** A keyring of one random version `r1`. */
const ring = () =>
  importTenantRootKeys(`r1:${encodeBase64url(crypto.getRandomValues(new Uint8Array(32)))}`, "K");

describe(wrapTenantDataKey, () => {
  it("wraps a key into sk1.<root>.<nonce>.<ciphertext> that unwraps back, with a fresh nonce each time", async () => {
    const keys = await ring();
    const key = crypto.getRandomValues(new Uint8Array(32));
    const first = await wrapTenantDataKey(keys.current, TENANT, "k1", key);
    const second = await wrapTenantDataKey(keys.current, TENANT, "k1", key);
    const [tag, root, nonce = "", body = ""] = first.split(".");
    expect([tag, root]).toEqual(["sk1", "r1"]);
    expect(decodeBase64url(nonce)).toHaveLength(12);
    expect(decodeBase64url(body)).toHaveLength(48);
    expect(second).not.toBe(first);
    expect(first).not.toContain(encodeBase64url(key));
    expect(await unwrapTenantDataKey(keys, TENANT, "k1", first)).toEqual(key);
    expect(await unwrapTenantDataKey(keys, TENANT, "k1", second)).toEqual(key);
  });

  it("refuses a key that is not 32 bytes", async () => {
    const keys = await ring();
    await expect(wrapTenantDataKey(keys.current, TENANT, "k1", new Uint8Array(16))).rejects.toThrow(
      "A tenant data key is 32 bytes",
    );
  });
});

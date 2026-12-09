/**
 * Stackra file contract:
 * Purpose: unit tests of `CloudflareSecretsStoreDriver` against a fake Cloudflare API (STA-3858): names are read page
 *          by page; a create posts the secret with the Workers scope; a refused create whose name is in the store
 *          answers `exists`, else throws without the value; a store id that is not one is refused before any call.
 * Boundary: test only; `fetch` is replaced, no network. The values are test strings.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0542 (decision 8); ADR 0173; STA-3858.
 */
import { describe, expect, it } from "@stackra/testing";

import { CloudflareSecretsStoreDriver } from "#node/drivers/cloudflare-secrets-store.driver";

const STORE = "0123456789abcdef0123456789abcdef";

/** A driver over a fake API holding `names`, answering a create with `createStatus`. */
function driver(names: string[], createStatus = 200) {
  const seen: { method: string; url: string; body: unknown }[] = [];
  const store = new CloudflareSecretsStoreDriver();
  store.env = { CLOUDFLARE_API_TOKEN: "token", CLOUDFLARE_ACCOUNT_ID: "account" };
  store.fetch = (async (input: string | URL, init?: RequestInit) => {
    const url = String(input);
    const method = init?.method ?? "GET";
    seen.push({
      method,
      url,
      body: typeof init?.body === "string" ? JSON.parse(init.body) : undefined,
    });
    if (method === "POST")
      return new Response(JSON.stringify({ success: createStatus < 300, result: [] }), {
        status: createStatus,
      });
    const page = Number(new URL(url).searchParams.get("page"));
    const result = names.slice((page - 1) * 100, page * 100).map((name) => ({ name }));
    return new Response(JSON.stringify({ success: true, result }), { status: 200 });
  }) as typeof fetch;
  return { store, seen };
}

describe(CloudflareSecretsStoreDriver, () => {
  it("reads every page of names", async () => {
    const many = Array.from({ length: 150 }, (_, index) => `name_${index}`);
    const { store, seen } = driver(many);
    expect(await store.names(STORE)).toEqual(many);
    expect(seen.map((request) => request.url)).toEqual([
      `https://api.cloudflare.com/client/v4/accounts/account/secrets_store/stores/${STORE}/secrets?per_page=100&page=1`,
      `https://api.cloudflare.com/client/v4/accounts/account/secrets_store/stores/${STORE}/secrets?per_page=100&page=2`,
    ]);
  });

  it("creates a secret scoped to Workers", async () => {
    const { store, seen } = driver([]);
    expect(await store.create(STORE, "billing_staging_key", "test-value-1")).toBe("created");
    expect(seen[0]).toMatchObject({
      method: "POST",
      body: [{ name: "billing_staging_key", value: "test-value-1", scopes: ["workers"] }],
    });
  });

  it("answers exists for a refused name the store holds, and throws without the value otherwise", async () => {
    expect(
      await driver(["billing_staging_key"], 409).store.create(STORE, "billing_staging_key", "v"),
    ).toBe("exists");
    const failure = await driver([], 400)
      .store.create(STORE, "billing_staging_key", "test-value-2")
      .catch((error: unknown) => error);
    expect(failure).toBeInstanceOf(Error);
    expect((failure as Error).message).not.toContain("test-value-2");
  });

  it("refuses a store id that is not one before any call", async () => {
    const { store, seen } = driver([]);
    await expect(store.names("not-an-id")).rejects.toThrow("does not hold a store id");
    expect(seen).toEqual([]);
  });
});

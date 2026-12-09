/**
 * Stackra file contract:
 * Purpose: unit tests of `CloudflareApiResourcesDriver` with a fake `fetch` (STA-3856): it reads every page of the
 *          Queues and KV lists and follows R2's cursor; it creates a queue, a bucket and a namespace with the right
 *          paths and bodies and answers the namespace's id; it sends the token only as the bearer header; and an API
 *          error names the step and Cloudflare's message, never the token.
 * Boundary: test only; a fake `fetch`, no network. The token is an obvious placeholder.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0542 (decisions 3 and 4); ADR 0173; STA-3856.
 */
import { describe, expect, it } from "@stackra/testing";

import { CloudflareApiResourcesDriver } from "#node/drivers/cloudflare-api-resources.driver";

/** One recorded request. */
interface Seen {
  readonly method: string;
  readonly path: string;
  readonly body?: unknown;
  readonly authorization?: string;
}

/** The fake account's placeholder credentials. */
const ENV = { CLOUDFLARE_ACCOUNT_ID: "acct-1", CLOUDFLARE_API_TOKEN: "test-token-not-real" };

/** A driver whose `fetch` answers `answer(method, path)`; records every request. */
function driverWith(answer: (method: string, path: string) => { status?: number; body: unknown }) {
  const seen: Seen[] = [];
  const driver = new CloudflareApiResourcesDriver();
  driver.env = ENV;
  driver.fetch = (async (input: string | URL, init?: RequestInit) => {
    const url = new URL(String(input));
    const method = init?.method ?? "GET";
    const headers = (init?.headers ?? {}) as Record<string, string>;
    const path = url.pathname.replace("/client/v4/accounts/acct-1", "") + url.search;
    seen.push({
      method,
      path,
      ...(init?.body === undefined ? {} : { body: JSON.parse(String(init.body)) }),
      ...(headers["authorization"] === undefined
        ? {}
        : { authorization: headers["authorization"] }),
    });
    const { status = 200, body } = answer(method, path);
    return new Response(JSON.stringify(body), { status });
  }) as typeof fetch;
  return { driver, seen };
}

describe(CloudflareApiResourcesDriver, () => {
  it("reads every page of queues and namespaces, and follows the R2 cursor", async () => {
    const full = Array.from({ length: 100 }, (_, index) => ({ queue_name: `q-${index}` }));
    const { driver, seen } = driverWith((method, path) => {
      if (path === "/queues?page=1&per_page=100") return { body: { result: full } };
      if (path === "/queues?page=2&per_page=100")
        return { body: { result: [{ queue_name: "q-last" }] } };
      if (path === "/storage/kv/namespaces?page=1&per_page=100")
        return { body: { result: [{ id: "abc", title: "one" }], result_info: { total_pages: 1 } } };
      if (path === "/r2/buckets?per_page=1000")
        return {
          body: { result: { buckets: [{ name: "b-1" }] }, result_info: { cursor: "next" } },
        };
      if (path === "/r2/buckets?per_page=1000&cursor=next")
        return { body: { result: { buckets: [{ name: "b-2" }] }, result_info: {} } };
      return { status: 404, body: { errors: [{ message: `no route ${method} ${path}` }] } };
    });

    expect(await driver.listQueues()).toHaveLength(101);
    expect(await driver.listKvNamespaces()).toEqual([{ id: "abc", title: "one" }]);
    expect(await driver.listBuckets()).toEqual(["b-1", "b-2"]);
    expect(seen.every((request) => request.authorization === "Bearer test-token-not-real")).toBe(
      true,
    );
  });

  it("creates a queue, a bucket and a namespace", async () => {
    const { driver, seen } = driverWith((method, path) =>
      method === "POST" && path === "/storage/kv/namespaces"
        ? { body: { result: { id: "0f2a", title: "t" } } }
        : { body: { result: {} } },
    );

    await driver.createQueue("staging-identity-jobs");
    await driver.createBucket("identity-staging-media");
    const created = await driver.createKvNamespace("identity-staging-login-directory");

    expect(created).toEqual({ id: "0f2a", title: "identity-staging-login-directory" });
    expect(seen.map(({ method, path, body }) => ({ method, path, body }))).toEqual([
      { method: "POST", path: "/queues", body: { queue_name: "staging-identity-jobs" } },
      { method: "POST", path: "/r2/buckets", body: { name: "identity-staging-media" } },
      {
        method: "POST",
        path: "/storage/kv/namespaces",
        body: { title: "identity-staging-login-directory" },
      },
    ]);
  });

  it("names the step and Cloudflare's message on an error, never the token", async () => {
    const { driver } = driverWith(() => ({
      status: 403,
      body: { errors: [{ message: "Authentication error" }] },
    }));

    const failure = await driver.createQueue("q").then(
      () => new Error("expected a refusal"),
      (error: unknown) => error as Error,
    );
    expect(failure.message).toBe("Queues: create q: HTTP 403 (Authentication error)");
    expect(failure.message).not.toContain("test-token-not-real");
  });
});

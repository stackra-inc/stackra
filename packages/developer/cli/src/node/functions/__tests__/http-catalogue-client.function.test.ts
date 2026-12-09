/**
 * Stackra file contract:
 * Purpose: unit tests of `httpCatalogueClient` over a fake fetch: the catalogue item path, null on 404, the licence
 *          token as a bearer, the registry's version rows read as versions and an unreadable answer refused in one
 *          line (STA-3462, R9), a tarball checked against its integrity, a tarball named on an alias host read by its
 *          npm path on the registry's own origin (STA-3765), and any other tarball outside the registry refused.
 * Boundary: test only; never reaches a network.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0453 (decisions 4, 8 and 12).
 *                     ADR 0260 (amendment 2026-12-09, STA-3923: outbound calls are timed).
 */
import { createHash } from "node:crypto";

import { Duration } from "@stackra/contracts";
import { afterEach, describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { CLI_OUTBOUND_TIMEOUTS } from "#node/constants/cli-outbound-timeouts.constant";
import { httpCatalogueClient } from "#node/functions/http-catalogue-client.function";

const ORIGIN = "https://registry.test/";
const item = {
  name: "@stackra/skill-archify",
  scope: "@stackra",
  kind: "skill",
  description: null,
  latest: "0.1.0",
  distTags: { latest: "0.1.0" },
  access: "open",
  licence: "Apache-2.0",
  keywords: [],
  repository: null,
  homepage: null,
  publishedAt: "2026-10-27T00:00:00.000Z",
  deprecated: null,
  stackra: { kind: "skill" },
};
const bytes = new Uint8Array([1, 2, 3]);
const integrity = `sha512-${createHash("sha512").update(bytes).digest("base64")}`;

/** A fake fetch answering from `routes` by URL; records every call with all its arguments. */
const fakeFetch = (routes: Record<string, () => Response>) => {
  const calls: unknown[][] = [];
  const fetcher = (async (...args: Parameters<typeof fetch>) => {
    calls.push(args);
    const route = routes[String(args[0])];
    return route === undefined ? new Response(null, { status: 404 }) : route();
  }) as typeof fetch;
  return { calls, fetcher };
};

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("httpCatalogueClient", () => {
  /** The default fetch is the timed one: a registry that never answers is `request_timed_out`, after the registry timeout. */
  it("gives up on a registry that never answers, after the registry timeout", async () => {
    vi.useFakeTimers();
    // A hanging upstream: it settles only when the request's signal aborts.
    vi.stubGlobal(
      "fetch",
      (request: Request) =>
        new Promise<Response>((_resolve, reject) => {
          request.signal.addEventListener("abort", () => {
            reject(request.signal.reason);
          });
        }),
    );
    const client = httpCatalogueClient({ origin: ORIGIN, token: undefined });
    const pending = client.item("@stackra/skill-archify").catch((error: unknown) => error);
    // Two attempts, each given the full timeout (a GET is safe to repeat), with the backoff between them.
    await vi.advanceTimersByTimeAsync(
      Duration.toMilliseconds(CLI_OUTBOUND_TIMEOUTS.registry) * 2 + 10_000,
    );
    expect(await pending).toMatchObject({ code: "request_timed_out" });
  });

  it("reads an item, null when missing, with the token as a bearer", async () => {
    const { calls, fetcher } = fakeFetch({
      [`${ORIGIN}-/stackra/v1/catalogue/@stackra/skill-archify`]: () => Response.json(item),
    });
    const client = httpCatalogueClient({ origin: ORIGIN, token: "stkl_x" }, fetcher);
    expect(await client.item("@stackra/skill-archify")).toEqual(item);
    expect(await client.item("@stackra/skill-none")).toBeNull();
    expect(calls[0]?.[1]).toEqual({ headers: { authorization: "Bearer stkl_x" } });
  });

  /** The one-item endpoint lists `{ version, publishedAt, deprecated }` rows; `add` compares version strings. */
  it("reads the registry's version rows as version strings", async () => {
    const rows = [{ version: "0.1.0", publishedAt: "2026-10-27T00:00:00.000Z", deprecated: null }];
    const { fetcher } = fakeFetch({
      [`${ORIGIN}-/stackra/v1/catalogue/@stackra/skill-archify`]: () =>
        Response.json({ ...item, versions: rows }),
    });
    const client = httpCatalogueClient({ origin: ORIGIN, token: undefined }, fetcher);
    expect((await client.item("@stackra/skill-archify"))?.versions).toEqual(["0.1.0"]);
  });

  /** An answer the schema refuses is one line naming the field, not zod's issue list. */
  it("refuses an unreadable catalogue answer in one line", async () => {
    const { fetcher } = fakeFetch({
      [`${ORIGIN}-/stackra/v1/catalogue/@stackra/skill-archify`]: () =>
        Response.json({ ...item, access: "public" }),
    });
    const client = httpCatalogueClient({ origin: ORIGIN, token: undefined }, fetcher);
    const refusal = await client.item("@stackra/skill-archify").catch((error: Error) => error);
    expect(refusal).toBeInstanceOf(Error);
    expect((refusal as Error).message).toMatch(
      /^@stackra\/skill-archify: cannot read the registry's catalogue answer at access \(/,
    );
    expect((refusal as Error).message).not.toContain("\n");
  });

  it("fetches a tarball and checks its integrity", async () => {
    const tarball = `${ORIGIN}@stackra/skill-archify/-/skill-archify-0.1.0.tgz`;
    const manifest = (sri: string) => () => Response.json({ dist: { tarball, integrity: sri } });
    const good = fakeFetch({
      [`${ORIGIN}@stackra/skill-archify/0.1.0`]: manifest(integrity),
      [tarball]: () => new Response(bytes),
    });
    const client = httpCatalogueClient({ origin: ORIGIN, token: undefined }, good.fetcher);
    expect(await client.tarball("@stackra/skill-archify", "0.1.0")).toEqual({ bytes, integrity });
    expect(good.calls[0]?.[1]).toEqual({ headers: {} });

    const bad = fakeFetch({
      [`${ORIGIN}@stackra/skill-archify/0.1.0`]: manifest("sha512-AAAA"),
      [tarball]: () => new Response(bytes),
    });
    await expect(
      httpCatalogueClient({ origin: ORIGIN, token: undefined }, bad.fetcher).tarball(
        "@stackra/skill-archify",
        "0.1.0",
      ),
    ).rejects.toThrow(/integrity/);
  });

  it("refuses a tarball outside the registry, so the token never leaves it", async () => {
    const { calls, fetcher } = fakeFetch({
      [`${ORIGIN}@stackra/skill-archify/0.1.0`]: () =>
        Response.json({ dist: { tarball: "https://elsewhere.test/a.tgz", integrity } }),
    });
    await expect(
      httpCatalogueClient({ origin: ORIGIN, token: "stkl_x" }, fetcher).tarball(
        "@stackra/skill-archify",
        "0.1.0",
      ),
    ).rejects.toThrow(/outside the registry/);
    expect(calls).toHaveLength(1);
  });

  /** STA-3765: a registry whose packuments still name its old host must not stop `stackra create`. */
  it("reads a tarball named on an alias host from the registry's own origin, with the token", async () => {
    const alias = "https://old-registry.test/@stackra/skill-archify/-/skill-archify-0.1.0.tgz";
    const { calls, fetcher } = fakeFetch({
      [`${ORIGIN}@stackra/skill-archify/0.1.0`]: () =>
        Response.json({ dist: { tarball: alias, integrity } }),
      [`${ORIGIN}@stackra/skill-archify/-/skill-archify-0.1.0.tgz`]: () => new Response(bytes),
    });
    const client = httpCatalogueClient({ origin: ORIGIN, token: "stkl_x" }, fetcher);
    expect(await client.tarball("@stackra/skill-archify", "0.1.0")).toEqual({ bytes, integrity });
    expect(calls.map((call) => String(call[0]))).toEqual([
      `${ORIGIN}@stackra/skill-archify/0.1.0`,
      `${ORIGIN}@stackra/skill-archify/-/skill-archify-0.1.0.tgz`,
    ]);
    expect(calls[1]?.[1]).toEqual({ headers: { authorization: "Bearer stkl_x" } });
  });

  it.each([
    ["another package's tarball", "https://old-registry.test/@stackra/other/-/other-0.1.0.tgz"],
    ["a nested file", "https://old-registry.test/@stackra/skill-archify/-/x/a.tgz"],
    ["a query string", "https://old-registry.test/@stackra/skill-archify/-/a.tgz?next=1"],
    ["a file that is no tarball", "https://old-registry.test/@stackra/skill-archify/-/a.js"],
  ])("still refuses %s on another host", async (_what, tarball) => {
    const { calls, fetcher } = fakeFetch({
      [`${ORIGIN}@stackra/skill-archify/0.1.0`]: () =>
        Response.json({ dist: { tarball, integrity } }),
    });
    await expect(
      httpCatalogueClient({ origin: ORIGIN, token: "stkl_x" }, fetcher).tarball(
        "@stackra/skill-archify",
        "0.1.0",
      ),
    ).rejects.toThrow(/outside the registry/);
    expect(calls).toHaveLength(1);
  });
});

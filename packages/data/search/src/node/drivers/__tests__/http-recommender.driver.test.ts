/**
 * Stackra file contract:
 * Purpose: unit tests of `HttpRecommenderDriver`: it posts `{ tenant, item, kind, limit }` to `<url>/recommend` with the token
 *          read from the runtime secret store, returns `[{ id, score }]` without the item itself and cut at the limit, and
 *          refuses a missing endpoint, a call with no scope, a bad limit, an unbound token secret, an error status (the
 *          catalogued `upstream_failed` for a 5xx) and a malformed answer; a hanging image is refused with
 *          `RequestTimedOutError` at the configured `timeout`; it never reads the environment.
 * Boundary: test only; `fetch` is replaced (it receives one `Request`), so no request leaves the process, and the
 *           timeout test runs on fake timers; the token is a test value held by a stand-in `SecretStore`.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0492 (decision 8); ADR 0173; ADR 0260 (amendment 2026-12-09,
 *                     STA-3923).
 */
import { buildConfig } from "@stackra/config";
import { SecretStore } from "@stackra/config/contracts";
import { Duration, type ScopeRef } from "@stackra/contracts";
import { isRefusal } from "@stackra/errors";
import { afterEach, describe, expect, it } from "@stackra/testing";
import { RequestTimedOutError, UpstreamFailedError } from "@stackra/transport";
import { vi } from "vitest";

import { SearchConfig } from "#config/search.config";
import { Recommender } from "#contracts/ports/recommender.port";
import { HttpRecommenderDriver } from "#node/drivers/http-recommender.driver";

/** A secret store holding `values`. */
function storeOf(values: Readonly<Record<string, string>>): SecretStore {
  return Object.assign(Object.create(SecretStore.prototype) as SecretStore, {
    get: (name: string) => values[name],
  });
}

const SCOPE: ScopeRef = { id: "scp_01jab3k4m5n6p7q8r9s0t1v2w3", path: "acme" };

const SECRETS = storeOf({ SEARCH_RECOMMENDER_TOKEN: "test-only-token" });

/** A recommender over the test endpoint. */
function recommender(
  tokenSecret: string | null = null,
  timeout: Duration = Duration.seconds(10),
): HttpRecommenderDriver {
  return new HttpRecommenderDriver(
    buildConfig(SearchConfig, {
      values: {
        recommender: {
          url: "https://recommend.test/",
          tokenSecret,
          limit: 2,
          cooccurrence: null,
          timeout,
        },
      },
    }),
    SECRETS,
  );
}

/** Replaces `fetch` with an endpoint answering `reply`. */
function endpoint(
  status = 200,
  reply: unknown = [
    { id: "p1", score: 3 },
    { id: "p2", score: 2 },
    { id: "p3", score: 1 },
  ],
) {
  return vi
    .spyOn(globalThis, "fetch")
    .mockImplementation(async () => new Response(JSON.stringify(reply), { status }));
}

/** A `fetch` that never answers and rejects, as the platform does, once the request's signal aborts. */
function hang() {
  return vi.spyOn(globalThis, "fetch").mockImplementation(
    (input) =>
      new Promise((_, reject) => {
        (input as Request).signal.addEventListener(
          "abort",
          () => reject(new DOMException("The operation was aborted.", "AbortError")),
          { once: true },
        );
      }),
  );
}

/** The request the `n`th call received. */
function sentOf(fetch: ReturnType<typeof endpoint>, n = 0): Request {
  return fetch.mock.calls[n]?.[0] as Request;
}

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

describe("HttpRecommenderDriver", () => {
  it("posts the tenant, item and kind with the token, and cuts at the default limit", async () => {
    const fetch = endpoint();
    const driver = recommender("SEARCH_RECOMMENDER_TOKEN");
    expect(driver).toBeInstanceOf(Recommender);
    expect(await driver.similar("p0", { scope: SCOPE })).toEqual([
      { id: "p1", score: 3 },
      { id: "p2", score: 2 },
    ]);
    const request = sentOf(fetch);
    expect(request.url).toBe("https://recommend.test/recommend");
    expect(request.headers.get("authorization")).toBe("Bearer test-only-token");
    expect(await request.json()).toEqual({
      tenant: SCOPE.id,
      item: "p0",
      kind: "similar",
      limit: 2,
    });
  });

  it("asks for bought-together, drops the item itself and takes the call's limit", async () => {
    const fetch = endpoint(200, [
      { id: "p0", score: 9 },
      { id: "p1", score: 3 },
    ]);
    expect(await recommender().boughtTogether("p0", { scope: SCOPE, limit: 5 })).toEqual([
      { id: "p1", score: 3 },
    ]);
    expect(await sentOf(fetch).json()).toMatchObject({ kind: "bought_together", limit: 5 });
    expect(sentOf(fetch).headers.has("authorization")).toBe(false);
  });

  it("never reads the token from the environment", async () => {
    vi.stubEnv("STACKRA_TEST_RECOMMENDER_TOKEN", "from-the-environment");
    endpoint();
    await expect(
      recommender("STACKRA_TEST_RECOMMENDER_TOKEN").similar("p0", { scope: SCOPE }),
    ).rejects.toThrow(/not bound/);
  });

  it("refuses what it cannot use", async () => {
    expect(() => new HttpRecommenderDriver(buildConfig(SearchConfig), SECRETS)).toThrow(
      /search\.recommender/,
    );
    endpoint();
    await expect(recommender().similar("p0")).rejects.toThrow(TypeError);
    await expect(recommender().similar("p0", { scope: SCOPE, limit: 0 })).rejects.toThrow(
      RangeError,
    );
    vi.restoreAllMocks();
    endpoint(503);
    expect(
      isRefusal(
        await recommender()
          .similar("p0", { scope: SCOPE })
          .catch((error: unknown) => error),
        UpstreamFailedError,
      ),
    ).toBe(true);
    vi.restoreAllMocks();
    endpoint(200, [{ id: 1, score: "x" }]);
    await expect(recommender().similar("p0", { scope: SCOPE })).rejects.toThrow(RangeError);
  });

  it("is refused with RequestTimedOutError when the image hangs past the configured timeout", async () => {
    vi.useFakeTimers();
    hang();
    const pending = recommender(null, Duration.seconds(2))
      .similar("p0", { scope: SCOPE })
      .catch((error: unknown) => error);
    await vi.advanceTimersByTimeAsync(2000);
    expect(isRefusal(await pending, RequestTimedOutError)).toBe(true);
  });
});

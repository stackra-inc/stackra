/**
 * Stackra file contract:
 * Purpose: unit tests of `HttpRerankerDriver`: it passes the reranker conformance suite over a replaced `fetch`, posts
 *          `{ query, texts }` to `<url>/rerank` with the token read from the runtime secret store under the configured
 *          name, maps `[{ index, score }]` back to candidate ids best first, and refuses a missing endpoint, an unbound
 *          token secret, an error status (`upstream_failed` for a 5xx, `upstream_refused` for another 4xx), an unknown
 *          index and a bad score; a hanging endpoint is refused with `RequestTimedOutError` at the configured
 *          `timeout`; it never reads the environment.
 * Boundary: test only; `fetch` is replaced (it receives one `Request`), so no request leaves the process, and the
 *           timeout test runs on fake timers; the token is a test value held by a stand-in `SecretStore`.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0089 (decision 5); ADR 0492 (decision 4); ADR 0173; ADR 0260
 *                     (amendment 2026-12-09, STA-3923).
 */
import { buildConfig } from "@stackra/config";
import { SecretStore } from "@stackra/config/contracts";
import { Duration } from "@stackra/contracts";
import { isRefusal } from "@stackra/errors";
import { afterEach, describe, expect, it } from "@stackra/testing";
import {
  RequestTimedOutError,
  UpstreamFailedError,
  UpstreamRefusedError,
} from "@stackra/transport";
import { vi } from "vitest";

import { SearchConfig } from "#config/search.config";
import { Reranker } from "#contracts/ports/reranker.port";
import { HttpRerankerDriver } from "#node/drivers/http-reranker.driver";
import { runRerankerConformance } from "#testing/run-reranker-conformance.function";

/** A secret store holding `values`. */
function storeOf(values: Readonly<Record<string, string>>): SecretStore {
  return Object.assign(Object.create(SecretStore.prototype) as SecretStore, {
    get: (name: string) => values[name],
  });
}

/** The test store: one bound token. */
const SECRETS = storeOf({ SEARCH_RERANKER_TOKEN: "test-only-token" });

/** A reranker over the test endpoint. */
function reranker(
  tokenSecret: string | null = null,
  topN = 50,
  timeout: Duration = Duration.seconds(10),
): HttpRerankerDriver {
  return new HttpRerankerDriver(
    buildConfig(SearchConfig, {
      values: {
        reranker: {
          url: "https://rerank.test/",
          tokenSecret,
          topN,
          timeout,
        },
      },
    }),
    SECRETS,
  );
}

/** Replaces `fetch` with an endpoint scoring each text by its length, in reverse order of index. */
function endpoint(status = 200, reply?: unknown) {
  return vi.spyOn(globalThis, "fetch").mockImplementation(async (request) => {
    const { texts } = (await (request as Request).clone().json()) as { texts: string[] };
    const scored = texts.map((text, index) => ({ index, score: text.length })).reverse();
    return new Response(JSON.stringify(reply ?? scored), { status });
  });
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

describe("HttpRerankerDriver", () => {
  it("passes the Reranker conformance suite", async () => {
    endpoint();
    expect(await runRerankerConformance(() => reranker())).toEqual([]);
  });

  it("posts the query and texts with the token from the secret store and returns ids best first", async () => {
    const fetch = endpoint();
    const driver = reranker("SEARCH_RERANKER_TOKEN", 20);
    expect(driver).toBeInstanceOf(Reranker);
    expect(driver.topN).toBe(20);
    expect(
      await driver.rerank(
        "shirt",
        [
          { id: "a", text: "x" },
          { id: "b", text: "xxx" },
        ],
        1,
      ),
    ).toEqual([{ id: "b", score: 3 }]);
    const request = sentOf(fetch);
    expect(request.url).toBe("https://rerank.test/rerank");
    expect(request.headers.get("authorization")).toBe("Bearer test-only-token");
    expect(await request.json()).toEqual({ query: "shirt", texts: ["x", "xxx"] });
  });

  it("never reads the token from the environment, and sends none when none is configured", async () => {
    vi.stubEnv("STACKRA_TEST_RERANKER_TOKEN", "from-the-environment");
    const fetch = endpoint();
    await expect(
      reranker("STACKRA_TEST_RERANKER_TOKEN").rerank("q", [{ id: "a", text: "x" }], 1),
    ).rejects.toThrow(/not bound/);
    await reranker().rerank("q", [{ id: "a", text: "x" }], 1);
    expect(sentOf(fetch).headers.has("authorization")).toBe(false);
  });

  it("refuses what it cannot use", async () => {
    expect(() => new HttpRerankerDriver(buildConfig(SearchConfig), SECRETS)).toThrow(
      /search\.reranker/,
    );
    const one = [{ id: "a", text: "x" }];
    endpoint(503);
    // a 5xx is the catalogued, retryable refusal
    expect(
      isRefusal(
        await reranker()
          .rerank("q", one, 1)
          .catch((error: unknown) => error),
        UpstreamFailedError,
      ),
    ).toBe(true);
    vi.restoreAllMocks();
    endpoint(422);
    // another 4xx is a refusal that is not retryable
    expect(
      isRefusal(
        await reranker()
          .rerank("q", one, 1)
          .catch((error: unknown) => error),
        UpstreamRefusedError,
      ),
    ).toBe(true);
    vi.restoreAllMocks();
    endpoint(200, [{ index: 9, score: 1 }]);
    await expect(reranker().rerank("q", one, 1)).rejects.toThrow(RangeError);
    vi.restoreAllMocks();
    endpoint(200, [{ index: 0, score: "high" }]);
    await expect(reranker().rerank("q", one, 1)).rejects.toThrow(RangeError);
  });

  it("is refused with RequestTimedOutError when the endpoint hangs past the configured timeout", async () => {
    vi.useFakeTimers();
    hang();
    const pending = reranker(null, 50, Duration.seconds(4))
      .rerank("q", [{ id: "a", text: "x" }], 1)
      .catch((error: unknown) => error);
    await vi.advanceTimersByTimeAsync(4000);
    expect(isRefusal(await pending, RequestTimedOutError)).toBe(true);
  });
});

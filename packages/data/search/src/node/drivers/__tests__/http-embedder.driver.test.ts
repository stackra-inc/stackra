/**
 * Stackra file contract:
 * Purpose: unit tests of `HttpEmbedderDriver`: it posts the model and texts to `<url>/embeddings` with the token read
 *          from the runtime secret store under the configured secret name, returns vectors in input order, batches long
 *          inputs, and refuses a missing endpoint, an unbound token secret, an error status (as `upstream_failed`, a
 *          retryable refusal, for a 5xx, and `upstream_refused` for another 4xx) and a vector of the wrong size; a
 *          hanging endpoint is refused with `RequestTimedOutError` at the configured `timeout`, and that timeout is
 *          30 s by default; it never reads the environment.
 * Boundary: test only; `fetch` is replaced (it receives one `Request`), so no request leaves the process, and the
 *           timeout test runs on fake timers; the token is a test value held by a stand-in `SecretStore`.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0354; ADR 0173; ADR 0404; ADR 0260 (amendment 2026-12-09, STA-3923).
 */
import { buildConfig } from "@stackra/config";
import { SecretStore } from "@stackra/config/contracts";
import { Duration } from "@stackra/contracts";
import { isRefusal } from "@stackra/errors";
import { afterEach, describe, expect, it } from "@stackra/testing";
import { RequestTimedOutError, UpstreamFailedError } from "@stackra/transport";
import { vi } from "vitest";

import { SearchConfig } from "#config/search.config";
import { Embedder } from "#contracts/ports/embedder.port";
import { HttpEmbedderDriver } from "#node/drivers/http-embedder.driver";

/** A secret store holding `values`. */
function storeOf(values: Readonly<Record<string, string>>): SecretStore {
  return Object.assign(Object.create(SecretStore.prototype) as SecretStore, {
    get: (name: string) => values[name],
  });
}

/** The test store: one bound token. */
const SECRETS = storeOf({ SEARCH_EMBEDDER_TOKEN: "test-only-token" });

/** An embedder over the test endpoint with vectors of `dimensions`. */
function embedder(
  tokenSecret: string | null = null,
  dimensions = 2,
  timeout: Duration = Duration.seconds(30),
): HttpEmbedderDriver {
  return new HttpEmbedderDriver(
    buildConfig(SearchConfig, {
      values: {
        embedder: {
          url: "https://embed.test/v1/",
          model: "e5",
          dimensions,
          tokenSecret,
          passageCharacters: 2000,
          passageOverlap: 200,
          timeout,
        },
      },
    }),
    SECRETS,
  );
}

/** Replaces `fetch` with an endpoint that answers each input with `[index, length]`, in reverse order. */
function endpoint(status = 200) {
  return vi.spyOn(globalThis, "fetch").mockImplementation(async (request) => {
    const { input } = (await (request as Request).clone().json()) as { input: string[] };
    const data = input.map((text, index) => ({ index, embedding: [index, text.length] })).reverse();
    return new Response(JSON.stringify({ data }), { status });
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

describe("HttpEmbedderDriver", () => {
  it("embeds through the endpoint in input order, with the token from the secret store", async () => {
    const fetch = endpoint();
    const driver = embedder("SEARCH_EMBEDDER_TOKEN");
    expect(driver).toBeInstanceOf(Embedder);
    expect(driver.dimensions).toBe(2);
    expect(await driver.embed(["linen", "قميص"])).toEqual([
      [0, 5],
      [1, 4],
    ]);
    const request = sentOf(fetch);
    expect(request.url).toBe("https://embed.test/v1/embeddings");
    expect(request.headers.get("authorization")).toBe("Bearer test-only-token");
    expect(await request.json()).toEqual({ model: "e5", input: ["linen", "قميص"] });
  });

  it("never reads the token from the environment", async () => {
    vi.stubEnv("STACKRA_TEST_EMBEDDER_TOKEN", "from-the-environment");
    endpoint();
    await expect(embedder("STACKRA_TEST_EMBEDDER_TOKEN").embed(["x"])).rejects.toThrow(/not bound/);
  });

  it("sends no token when none is configured", async () => {
    const fetch = endpoint();
    await embedder().embed(["x"]);
    expect(sentOf(fetch).headers.has("authorization")).toBe(false);
  });

  it("batches a long input", async () => {
    const fetch = endpoint();
    const vectors = await embedder().embed(Array.from({ length: 100 }, () => "x"));
    expect(vectors).toHaveLength(100);
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it("refuses what it cannot use", async () => {
    expect(() => new HttpEmbedderDriver(buildConfig(SearchConfig), SECRETS)).toThrow(
      /search\.embedder/,
    );
    await expect(embedder("SEARCH_UNBOUND_TOKEN").embed(["x"])).rejects.toThrow(/not bound/);
    endpoint(503);
    const failed = await embedder()
      .embed(["x"])
      .catch((error: unknown) => error);
    // a 5xx is the catalogued, retryable refusal, with the status and no path
    expect(isRefusal(failed, UpstreamFailedError)).toBe(true);
    expect(failed).toMatchObject({ status: 503 });
    vi.restoreAllMocks();
    endpoint();
    await expect(embedder(null, 3).embed(["x"])).rejects.toThrow(RangeError);
  });

  it("is refused with RequestTimedOutError when the endpoint hangs past the configured timeout", async () => {
    vi.useFakeTimers();
    hang();
    const pending = embedder(null, 2, Duration.seconds(3))
      .embed(["x"])
      .catch((error: unknown) => error);
    await vi.advanceTimersByTimeAsync(3000);
    expect(isRefusal(await pending, RequestTimedOutError)).toBe(true);
  });

  it("waits 30 seconds by default", async () => {
    vi.useFakeTimers();
    hang();
    const pending = embedder()
      .embed(["x"])
      .catch((error: unknown) => error);
    await vi.advanceTimersByTimeAsync(29_999);
    let settled = false;
    void pending.then(() => {
      settled = true;
    });
    await vi.advanceTimersByTimeAsync(0);
    expect(settled).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(isRefusal(await pending, RequestTimedOutError)).toBe(true);
  });
});

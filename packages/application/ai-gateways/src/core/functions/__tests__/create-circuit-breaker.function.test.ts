/**
 * Stackra file contract:
 * Purpose: unit tests of the breaker, the fallback chain and the terms check: the breaker opens after its failures,
 *          refuses while open, lets one trial through half-open and closes or reopens on it, and times a call out;
 *          the fallback provider moves along its chain past an open or failing provider; the terms check refuses a
 *          provider by region, retention, minors and data class, and drops a provider with no terms from the routes.
 * Boundary: test only; a fake clock and fake timers, the scripted mock gateway, no network.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0538 (decision 29).
 */
import { describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { checkProviderTerms } from "#core/functions/check-provider-terms.function";
import { createCircuitBreaker } from "#core/functions/create-circuit-breaker.function";
import { createFallbackProvider } from "#core/functions/create-fallback-provider.function";
import { routesWithinTerms } from "#core/functions/routes-within-terms.function";
import { termsRequestOf } from "#core/functions/terms-request-of.function";
import { withTermsFacts } from "#core/functions/with-terms-facts.function";
import type { ProviderTerms } from "#core/types/provider-terms.type";
import type { TermsFacts } from "#core/types/terms-facts.type";
import type { V4Model } from "#core/types/v4-model.type";
import { createMockGateway } from "#mock/functions/create-mock-gateway.function";

const prompt = [{ role: "user" as const, content: [{ type: "text" as const, text: "Hi" }] }];
const failing = () => Promise.reject(new Error("down"));
const route = (provider: string) => ({
  task: "chat",
  provider,
  model: "m",
  regions: ["eu"],
  zeroRetention: true,
});

describe(createCircuitBreaker, () => {
  it("opens after its failures, refuses while open, and decides on one half-open trial", async () => {
    let time = 0;
    const breaker = createCircuitBreaker({
      failures: 2,
      cooldownMs: 1000,
      timeoutMs: 500,
      now: () => time,
    });
    await expect(breaker.run(failing)).rejects.toThrow("down");
    expect(breaker.state()).toBe("closed");
    await expect(breaker.run(failing)).rejects.toThrow("down");
    expect(breaker.state()).toBe("open");
    await expect(breaker.run(async () => "ok")).rejects.toMatchObject({ code: "circuit_open" });
    time = 1000;
    expect(breaker.state()).toBe("half_open");
    await expect(breaker.run(failing)).rejects.toThrow("down");
    expect(breaker.state()).toBe("open");
    time = 2000;
    const held: { release?: (value: string) => void } = {};
    const trial = breaker.run(
      () =>
        new Promise<string>((resolve) => {
          held.release = resolve;
        }),
    );
    await expect(breaker.run(async () => "second")).rejects.toMatchObject({ code: "circuit_open" });
    held.release?.("ok");
    expect(await trial).toBe("ok");
    expect(breaker.state()).toBe("closed");
  });

  it("does not close for a slow call that succeeds after it opened", async () => {
    const breaker = createCircuitBreaker({
      failures: 1,
      cooldownMs: 1000,
      timeoutMs: 5000,
      now: () => 0,
    });
    const held: { release?: (value: string) => void } = {};
    const slow = breaker.run(
      () =>
        new Promise<string>((resolve) => {
          held.release = resolve;
        }),
    );
    await expect(breaker.run(failing)).rejects.toThrow("down");
    held.release?.("late");
    expect(await slow).toBe("late");
    expect(breaker.state()).toBe("open");
  });

  it("times a call out, aborts its signal and counts it as a failure", async () => {
    vi.useFakeTimers();
    try {
      const breaker = createCircuitBreaker({
        failures: 1,
        cooldownMs: 1000,
        timeoutMs: 50,
        now: () => 0,
      });
      let aborted = false;
      const call = breaker.run(
        (signal) =>
          new Promise((resolve) => {
            signal.addEventListener("abort", () => (aborted = true));
            setTimeout(resolve, 1000);
          }),
      );
      const settled = expect(call).rejects.toMatchObject({ code: "gateway_timeout" });
      await vi.advanceTimersByTimeAsync(60);
      await settled;
      expect(aborted).toBe(true);
      expect(breaker.state()).toBe("open");
    } finally {
      vi.useRealTimers();
    }
  });
});

/** Terms for a provider: EU, zero retention, minors allowed, general data. */
const fitTerms = (provider: string, overrides: Partial<ProviderTerms> = {}): ProviderTerms => ({
  provider,
  regions: ["eu"],
  zeroRetention: true,
  minors: true,
  dataClasses: ["general"],
  ...overrides,
});

/** A breaker per provider over the clock `time()`. */
function breakersOf(time: () => number, timeoutMs = 500) {
  const breakers = new Map<string, ReturnType<typeof createCircuitBreaker>>();
  return (provider: string) => {
    const found =
      breakers.get(provider) ??
      createCircuitBreaker({ failures: 1, cooldownMs: 1000, timeoutMs, now: time });
    breakers.set(provider, found);
    return found;
  };
}

/** The call facts of a minor's EU request with general data. */
const MINOR_EU = { dataClass: "general", minor: true, zeroRetention: true } as const;

/** `chain`'s model in the EU, bound to a minor's server facts. */
const boundModel = (
  chain: ReturnType<typeof createFallbackProvider>,
  facts: TermsFacts = MINOR_EU,
) => withTermsFacts(chain.model("default", "eu") as V4Model, facts);

describe(createFallbackProvider, () => {
  it("moves along the chain past a failing or open provider", async () => {
    const breakerOf = breakersOf(() => 0);
    let primaryCalls = 0;
    const primary = createMockGateway({
      provider: "primary",
      answer: () => {
        primaryCalls += 1;
        throw new Error("down");
      },
    });
    const secondary = createMockGateway({ provider: "secondary", answer: () => "From secondary" });
    const chain = createFallbackProvider({
      provider: "assistant",
      chain: [
        { driver: primary, model: "p1" },
        { driver: secondary, model: "s1" },
      ],
      breakers: breakerOf,
      termsOf: termsRequestOf,
      terms: [fitTerms("primary"), fitTerms("secondary")],
    });
    const model = boundModel(chain);
    const first = await model.doGenerate({ prompt });
    expect(first.content).toEqual([{ type: "text", text: "From secondary" }]);
    expect(breakerOf("primary").state()).toBe("open");
    await model.doGenerate({ prompt });
    expect(primaryCalls).toBe(1);
  });

  it("never sends a minor's EU request to a provider that keeps data or is US-only, and refuses when none fits", async () => {
    const calls: string[] = [];
    const gateway = (provider: string) =>
      createMockGateway({
        provider,
        answer: () => {
          calls.push(provider);
          return `From ${provider}`;
        },
      });
    const chain = createFallbackProvider({
      provider: "assistant",
      chain: [
        { driver: gateway("keeps"), model: "k" },
        { driver: gateway("us_only"), model: "u" },
        { driver: gateway("adults"), model: "a" },
        { driver: gateway("fit"), model: "f" },
      ],
      breakers: breakersOf(() => 0),
      termsOf: termsRequestOf,
      terms: [
        fitTerms("keeps", { zeroRetention: false }),
        fitTerms("us_only", { regions: ["us"] }),
        fitTerms("adults", { minors: false }),
        fitTerms("fit"),
      ],
    });
    const model = boundModel(chain);
    expect((await model.doGenerate({ prompt })).content).toEqual([
      { type: "text", text: "From fit" },
    ]);
    expect(calls).toEqual(["fit"]);
    const none = createFallbackProvider({
      provider: "assistant",
      chain: [{ driver: gateway("keeps"), model: "k" }],
      breakers: breakersOf(() => 0),
      termsOf: termsRequestOf,
      terms: [fitTerms("keeps", { zeroRetention: false })],
    });
    await expect(boundModel(none).doGenerate({ prompt })).rejects.toMatchObject({
      code: "no_provider_within_terms",
    });
    // With no server facts at all, the request is taken at its strictest: an unknown class every provider refuses.
    const unbound = chain.model("default", "eu") as V4Model;
    await expect(unbound.doGenerate({ prompt })).rejects.toMatchObject({
      code: "no_provider_within_terms",
    });
    // A caller's own facts can only make the request stricter: claiming an adult does not reach the adults-only one.
    const adultsOnly = createFallbackProvider({
      provider: "assistant",
      chain: [{ driver: gateway("adults"), model: "a" }],
      breakers: breakersOf(() => 0),
      termsOf: termsRequestOf,
      terms: [fitTerms("adults", { minors: false })],
    });
    await expect(
      boundModel(adultsOnly).doGenerate({
        prompt,
        providerOptions: { stackra: { minor: false, zeroRetention: false } },
      }),
    ).rejects.toMatchObject({ code: "no_provider_within_terms" });
    expect(calls).toEqual(["fit"]);
  });

  it("stops at the caller's abort without counting it or falling back", async () => {
    const breakerOf = breakersOf(() => 0);
    const controller = new AbortController();
    let secondCalls = 0;
    const slow = createMockGateway({
      provider: "slow",
      answer: () => {
        controller.abort();
        throw new Error("aborted by the user");
      },
    });
    const second = createMockGateway({
      provider: "second",
      answer: () => {
        secondCalls += 1;
        return "x";
      },
    });
    const chain = createFallbackProvider({
      provider: "assistant",
      chain: [
        { driver: slow, model: "s" },
        { driver: second, model: "t" },
      ],
      breakers: breakerOf,
      termsOf: termsRequestOf,
      terms: [fitTerms("slow"), fitTerms("second")],
    });
    await expect(
      boundModel(chain).doGenerate({
        prompt,
        abortSignal: controller.signal,
      }),
    ).rejects.toThrow();
    expect(breakerOf("slow").state()).toBe("closed");
    expect(secondCalls).toBe(0);
  });

  it("counts a stream that stalls after it opened against its provider", async () => {
    vi.useFakeTimers();
    try {
      const breakerOf = breakersOf(() => 0, 50);
      const stalled = {
        provider: "stalled",
        model: () =>
          ({
            specificationVersion: "v4",
            provider: "stalled",
            modelId: "s",
            supportedUrls: {},
            doGenerate: async () => {
              throw new Error("unused");
            },
            doStream: async () => ({
              stream: new ReadableStream({
                start(controller) {
                  controller.enqueue({ type: "stream-start", warnings: [] });
                },
              }),
            }),
          }) as unknown as V4Model,
      };
      const chain = createFallbackProvider({
        provider: "assistant",
        chain: [{ driver: stalled, model: "s" }],
        breakers: breakerOf,
        termsOf: termsRequestOf,
        terms: [fitTerms("stalled")],
      });
      const { stream } = await boundModel(chain).doStream({
        prompt,
      });
      const reader = stream.getReader();
      await reader.read();
      const next = expect(reader.read()).rejects.toMatchObject({ code: "gateway_timeout" });
      await vi.advanceTimersByTimeAsync(60);
      await next;
      expect(breakerOf("stalled").state()).toBe("open");
    } finally {
      vi.useRealTimers();
    }
  });
});

describe(checkProviderTerms, () => {
  const terms = {
    provider: "cloudflare",
    regions: ["eu"],
    zeroRetention: true,
    minors: false,
    dataClasses: ["general"],
  };

  it("refuses by region, retention, minors and data class", () => {
    const request = { region: "eu", zeroRetention: true, minor: false, dataClass: "general" };
    expect(checkProviderTerms(terms, request)).toEqual({ ok: true });
    expect(checkProviderTerms(terms, { ...request, region: "us" })).toEqual({
      ok: false,
      code: "region_not_served",
    });
    expect(checkProviderTerms({ ...terms, zeroRetention: false }, request)).toEqual({
      ok: false,
      code: "retention_not_zero",
    });
    expect(checkProviderTerms(terms, { ...request, minor: true })).toEqual({
      ok: false,
      code: "minors_not_allowed",
    });
    expect(checkProviderTerms(terms, { ...request, dataClass: "health" })).toEqual({
      ok: false,
      code: "data_class_not_allowed",
    });
  });

  it("keeps only the routes whose provider's terms fit, and drops a provider with no terms", () => {
    const kept = routesWithinTerms(
      [route("cloudflare"), route("remote_step"), route("unknown")],
      [terms, { ...terms, provider: "remote_step", minors: true }],
      { region: "eu", zeroRetention: true, minor: true, dataClass: "general" },
    );
    expect(kept.map((each) => each.provider)).toEqual(["remote_step"]);
  });
});

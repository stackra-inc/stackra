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

describe(createFallbackProvider, () => {
  it("moves along the chain past a failing or open provider", async () => {
    let time = 0;
    const breakers = new Map<string, ReturnType<typeof createCircuitBreaker>>();
    const breakerOf = (provider: string) => {
      const found =
        breakers.get(provider) ??
        createCircuitBreaker({ failures: 1, cooldownMs: 1000, timeoutMs: 500, now: () => time });
      breakers.set(provider, found);
      return found;
    };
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
    });
    const model = chain.model("default", "eu") as V4Model;
    const first = await model.doGenerate({ prompt });
    expect(first.content).toEqual([{ type: "text", text: "From secondary" }]);
    expect(breakerOf("primary").state()).toBe("open");
    await model.doGenerate({ prompt });
    expect(primaryCalls).toBe(1);
    const streamed = await model.doStream({ prompt });
    const parts: unknown[] = [];
    for await (const part of streamed.stream as unknown as AsyncIterable<unknown>) parts.push(part);
    expect(parts).toContainEqual({ type: "text-delta", id: "t0", delta: "From secondary" });
    time = 5000;
    const none = createFallbackProvider({
      provider: "none",
      chain: [{ driver: primary, model: "p1" }],
      breakers: breakerOf,
    });
    await expect((none.model("default", "eu") as V4Model).doGenerate({ prompt })).rejects.toThrow(
      "down",
    );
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
      { region: "eu", zeroRetention: true, minor: true },
    );
    expect(kept.map((each) => each.provider)).toEqual(["remote_step"]);
  });
});

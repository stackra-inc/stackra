/**
 * Stackra file contract:
 * Purpose: unit tests of the server-resolved terms facts: `termsFactsOf` follows the shared minors rule
 *          (`treatedAsMinor`: identity, everyone in the strict mode, an unknown age whenever `unknownAgeIsMinor` is set,
 *          and agrees with it on every case) and asks identity only about a user; `termsRequestOf` lets a call only tighten the server's facts; terms are
 *          found by the upstream model or provider; and a normal kit call, `AgentRuntime.prompt` over
 *          `createTermsAgentModels` and a fallback chain, succeeds within the server's facts while a client's
 *          `minor: false` is ignored.
 * Boundary: test only; `@stackra/ai`'s runtime over its memory stores, the scripted mock gateway, no network.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0538 (decisions 27, 28 and 29).
 */
import { AgentRuntime, MemoryConversationStoreDriver, MemoryRunStoreDriver } from "@stackra/ai";
import { describe, expect, it } from "@stackra/testing";

import { createCircuitBreaker } from "#core/functions/create-circuit-breaker.function";
import { createFallbackProvider } from "#core/functions/create-fallback-provider.function";
import { createTermsAgentModels } from "#core/functions/create-terms-agent-models.function";
import { termsFactsOf } from "#core/functions/terms-facts-of.function";
import { termsKeysOf } from "#core/functions/terms-key-of.function";
import { termsRequestOf } from "#core/functions/terms-request-of.function";
import { treatedAsMinor } from "@stackra/contracts";
import type { Actor } from "@stackra/contracts";
import type { ProviderTerms } from "#core/types/provider-terms.type";
import { createMockGateway } from "#mock/functions/create-mock-gateway.function";

const ADULT = { kind: "user", id: "usr_1", realm: "customer" } as Actor;
const CHILD = { kind: "user", id: "usr_2", realm: "customer" } as Actor;
const AGENT = { kind: "agent", id: "agt_1", onBehalfOf: CHILD } as Actor;
const OFF = { mode: "off" as const, unknownAgeIsMinor: true };

/** Facts from a host that knows only the adult's and the child's ages, in `minors` (the off mode by default). */
const factsOf = (
  actor: Actor,
  minors: { readonly mode: "off" | "strict"; readonly unknownAgeIsMinor: boolean } = OFF,
) =>
  termsFactsOf({
    actor,
    minors,
    isMinor: (human) => (human.id === "usr_2" ? true : human.id === "usr_1" ? false : undefined),
    dataClassOf: () => "general",
    zeroRetentionFor: () => false,
  });

/** Terms for `provider`: EU, keeps data, the given minors rule. */
const termsFor = (provider: string, minors: boolean): ProviderTerms => ({
  provider,
  regions: ["eu"],
  zeroRetention: false,
  minors,
  dataClasses: ["general"],
});

describe(termsFactsOf, () => {
  it("makes a minor from identity, from the strict mode, and from an unknown age when it counts", () => {
    const stranger = { kind: "user", id: "usr_9", realm: "customer" } as Actor;
    expect(factsOf(ADULT)).toEqual({ dataClass: "general", zeroRetention: false, minor: false });
    expect(factsOf(AGENT).minor).toBe(true);
    expect(factsOf(stranger).minor).toBe(true);
    expect(factsOf(stranger, { mode: "off", unknownAgeIsMinor: false }).minor).toBe(false);
    expect(factsOf(ADULT, { mode: "strict", unknownAgeIsMinor: false }).minor).toBe(true);
  });

  it("judges a child acting for an adult as a minor: a minor anywhere in the chain wins", () => {
    expect(factsOf({ ...CHILD, onBehalfOf: ADULT } as Actor).minor).toBe(true);
  });

  it("judges the child at the origin of a two-link chain, and a chain ending at a service as unknown", () => {
    const outer = { kind: "agent", id: "agt_9", onBehalfOf: AGENT } as Actor;
    expect(factsOf(outer).minor).toBe(true);
    const service = { kind: "service", id: "svc_1" } as Actor;
    const toService = { kind: "agent", id: "agt_8", onBehalfOf: service } as Actor;
    expect(factsOf(toService, { mode: "off", unknownAgeIsMinor: false }).minor).toBe(false);
    expect(factsOf(toService).minor).toBe(true);
  });

  it("agrees with treatedAsMinor on every answer and mode, and asks identity only about a user", () => {
    const asked: string[] = [];
    for (const known of [true, false, undefined])
      for (const mode of ["off", "strict"] as const)
        for (const unknownAgeIsMinor of [true, false]) {
          const minors = { mode, unknownAgeIsMinor };
          const facts = termsFactsOf({
            actor: AGENT,
            minors,
            isMinor: (human) => {
              asked.push(human.id);
              return known;
            },
            dataClassOf: () => undefined,
            zeroRetentionFor: () => false,
          });
          expect(facts.minor).toBe(treatedAsMinor(known, minors));
        }
    expect(new Set(asked)).toEqual(new Set(["usr_2"]));
    const job = { kind: "job", id: "job_1" } as Actor;
    const alone = termsFactsOf({
      actor: job,
      minors: { mode: "off", unknownAgeIsMinor: true },
      isMinor: () => false,
      dataClassOf: () => undefined,
      zeroRetentionFor: () => false,
    });
    expect(alone.minor).toBe(true);
  });
});

describe(termsRequestOf, () => {
  it("lets a call only tighten the server's facts", () => {
    const server = { stackra_server: { dataClass: "general", minor: true, zeroRetention: false } };
    const looser = termsRequestOf(
      { prompt: [], providerOptions: { ...server, stackra: { minor: false } } },
      "eu",
    );
    expect(looser.minor).toBe(true);
    const tighter = termsRequestOf(
      { prompt: [], providerOptions: { ...server, stackra: { zeroRetention: true } } },
      "eu",
    );
    expect(tighter.zeroRetention).toBe(true);
    const otherClass = termsRequestOf(
      { prompt: [], providerOptions: { ...server, stackra: { dataClass: "public" } } },
      "eu",
    );
    expect(otherClass.dataClass).toBeUndefined();
  });

  it("finds terms by the upstream model or provider, the driver only without an upstream", () => {
    expect(termsKeysOf("cloudflare", "openai/gpt-4o-mini")).toEqual([
      "openai/gpt-4o-mini",
      "openai",
    ]);
    expect(termsKeysOf("cloudflare", "workers-ai/llama")).toEqual([
      "workers-ai/llama",
      "workers-ai",
    ]);
    expect(termsKeysOf("remote_step", "llama")).toEqual(["llama", "remote_step"]);
  });
});

/** A runtime whose models go through a chain: an adults-only upstream first, a minors-safe one next. */
function runtimeFor() {
  const calls: string[] = [];
  const gateway = createMockGateway({
    provider: "cloudflare",
    answer: (_messages, model) => {
      calls.push(model);
      return `From ${model}`;
    },
  });
  const breakers = new Map<string, ReturnType<typeof createCircuitBreaker>>();
  const chain = createFallbackProvider({
    provider: "assistant",
    chain: [
      { driver: gateway, model: "openai/gpt-4o-mini" },
      { driver: gateway, model: "workers-ai/llama" },
    ],
    breakers: (provider) => {
      const found =
        breakers.get(provider) ??
        createCircuitBreaker({ failures: 3, cooldownMs: 1000, timeoutMs: 5000 });
      breakers.set(provider, found);
      return found;
    },
    termsOf: termsRequestOf,
    terms: [termsFor("openai", false), termsFor("workers-ai", true)],
  });
  const models = createTermsAgentModels({
    route: () => ({ driver: chain, model: "default", region: "eu" }),
    facts: factsOf,
  });
  const runtime = new AgentRuntime(
    new MemoryConversationStoreDriver(),
    new MemoryRunStoreDriver(),
    { tools: async () => [], call: async () => ({ outcome: "ok", output: null }) } as never,
    models,
    { instructions: async () => "You help." } as never,
    { enqueue: async () => undefined } as never,
    { now: () => new Date() } as never,
    { tokens: async () => undefined } as never,
    { getAll: () => [] } as never,
  );
  return { runtime, calls };
}

describe(createTermsAgentModels, () => {
  it("runs a normal kit call through the chain within the server's facts", async () => {
    const { runtime, calls } = runtimeFor();
    const agent = { key: "kit_assistant", task: "chat", tools: [], maxSteps: 2 };
    expect((await runtime.prompt(agent, "Hi", { actor: ADULT })).text).toBe(
      "From openai/gpt-4o-mini",
    );
    expect((await runtime.prompt(agent, "Hi", { actor: AGENT })).text).toBe(
      "From workers-ai/llama",
    );
    expect(calls).toEqual(["openai/gpt-4o-mini", "workers-ai/llama"]);
  });

  it("ignores a client's minor: false: the server's facts decide", async () => {
    const { calls } = runtimeFor();
    const models = createTermsAgentModels({
      route: () => ({
        driver: createFallbackProvider({
          provider: "assistant",
          chain: [
            {
              driver: createMockGateway({
                provider: "cloudflare",
                answer: (_m, model) => {
                  calls.push(model);
                  return "x";
                },
              }),
              model: "openai/gpt-4o-mini",
            },
          ],
          breakers: () => createCircuitBreaker({ failures: 3, cooldownMs: 1000, timeoutMs: 5000 }),
          termsOf: termsRequestOf,
          terms: [termsFor("openai", false)],
        }),
        model: "default",
        region: "eu",
      }),
      facts: factsOf,
    });
    const model = await models.model("chat", AGENT);
    await expect(
      (model as unknown as { doGenerate: (call: object) => Promise<unknown> }).doGenerate({
        prompt: [{ role: "user", content: [{ type: "text", text: "Hi" }] }],
        providerOptions: {
          stackra: { minor: false },
          stackra_server: { minor: false, zeroRetention: false, dataClass: "general" },
        },
      }),
    ).rejects.toMatchObject({ code: "no_provider_within_terms" });
    expect(calls).toEqual([]);
  });
});

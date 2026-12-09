/**
 * Stackra file contract:
 * Purpose: unit tests of the `app_services` `ModelProviders` driver (STA-3635), end to end through the AI SDK: the
 *          driver lists one provider `app_services` that `resolveModel` finds; `streamText` and `generateText` post
 *          the text conversation, the tier and the system instruction to `<appServicesUrl>/api/app-services/ai/
 *          generate` with no credential and read the streamed UI message parts back as text, token counts and the
 *          metered credits; an error part fails `generateText` without a retry; a refusal (402) is an `APICallError`
 *          with the route's code and no prompt; tools and file parts are refused before any call; an empty base
 *          address fails closed; a platform that never starts answering fails the call at exactly
 *          `appServicesTimeoutMs`; and the AI configuration's schema and shape agree.
 * Boundary: test only; `fetch` is a stub that receives one `Request`, records it and answers server-sent events the test
 *           writes in the route's format; no network and no model; fake timers stand in for the wait of the timeout test.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0269 (tests import @stackra/testing); ADR 0156; STA-3635; ADR
 *                     0260 (amendment 2026-12-09, STA-3923).
 */
import { buildConfig } from "@stackra/config";
import { afterEach, describe, expect, it } from "@stackra/testing";
import { Schema } from "@stackra/validation";
import {
  APICallError,
  generateText,
  LoadSettingError,
  streamText,
  UnsupportedFunctionalityError,
} from "ai";
import { vi } from "vitest";

import { AiConfig } from "#config/ai.config";
import { AI_CONFIG_SCHEMA } from "#core/constants/ai-config-schema.constant";
import { AppServicesModelProvidersDriver } from "#core/drivers/app-services-model-providers.driver";
import { resolveModel } from "#core/functions/resolve-model.function";
import { AiOptions } from "#core/schemas/ai-options.schema";
import type { RouteChoice } from "#core/types/route-choice.type";

/** The platform's base address in these tests. */
const BASE = "https://apps.acme.example";

/** One recorded request: its URL, headers and parsed body. */
interface Seen {
  readonly url: string;
  readonly headers: Headers;
  readonly body: Record<string, unknown>;
}

/** A server-sent events answer of `parts`, ended by `[DONE]`. */
const events = (parts: readonly unknown[], status = 200): Response =>
  new Response(
    [...parts.map((part) => `data: ${JSON.stringify(part)}\n\n`), "data: [DONE]\n\n"].join(""),
    { status, headers: { "content-type": "text/event-stream" } },
  );

/** The route's answer for `text`, with its token counts and credits. */
const answer = (text: string): Response =>
  events([
    { type: "start", messageId: "msg_1" },
    { type: "start-step" },
    { type: "text-start", id: "msg_1-0" },
    { type: "text-delta", id: "msg_1-0", delta: text.slice(0, 3) },
    { type: "text-delta", id: "msg_1-0", delta: text.slice(3) },
    { type: "text-end", id: "msg_1-0" },
    { type: "finish-step" },
    { type: "finish", messageMetadata: { inputTokens: 12, outputTokens: 5, credits: 2 } },
  ]);

/** Stubs `fetch` with `respond`, recording each request in the returned list. */
function stubFetch(respond: () => Response): Seen[] {
  const seen: Seen[] = [];
  // outboundFetch hands the platform one Request.
  vi.stubGlobal("fetch", async (request: Request) => {
    seen.push({
      url: request.url,
      headers: request.headers,
      body: (await request.json()) as Record<string, unknown>,
    });
    return respond();
  });
  return seen;
}

/** The `fast` model through the driver over `values` on top of the base address. */
const modelOf = (values: Record<string, unknown> = {}) => {
  const driver = new AppServicesModelProvidersDriver(
    buildConfig(AiConfig, { values: { appServicesUrl: BASE, ...values } }),
  );
  const choice: RouteChoice = {
    kind: "routed",
    route: {
      task: "chat",
      provider: "app_services",
      model: "fast",
      regions: ["eu"],
      zeroRetention: false,
    },
    region: "eu",
    disclosed: false,
  };
  return resolveModel(choice, driver.drivers());
};

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("AppServicesModelProvidersDriver", () => {
  it("lists one app_services provider", () => {
    const driver = new AppServicesModelProvidersDriver(buildConfig(AiConfig));
    expect(driver.drivers().map((each) => each.provider)).toEqual(["app_services"]);
  });

  it("generates text through the route with the tier, the system instruction and no credential", async () => {
    const seen = stubFetch(() => answer("Hello there"));
    const result = await generateText({
      model: modelOf(),
      system: "Answer briefly.",
      messages: [
        { role: "user", content: "Hi" },
        { role: "assistant", content: "Hello, how can I help?" },
        { role: "user", content: "Greet me" },
      ],
      maxOutputTokens: 200,
    });
    expect(result.text).toBe("Hello there");
    expect(result.usage.inputTokens).toBe(12);
    expect(result.usage.outputTokens).toBe(5);
    expect(result.providerMetadata).toEqual({ app_services: { credits: 2 } });
    expect(seen).toHaveLength(1);
    expect(seen[0]?.url).toBe(`${BASE}/api/app-services/ai/generate`);
    expect(seen[0]?.headers.get("authorization")).toBeNull();
    expect(seen[0]?.headers.get("accept")).toBe("text/event-stream");
    expect(seen[0]?.body).toEqual({
      tier: "fast",
      system: "Answer briefly.",
      maxOutputTokens: 200,
      messages: [
        { id: "m1", role: "user", parts: [{ type: "text", text: "Hi" }] },
        { id: "m2", role: "assistant", parts: [{ type: "text", text: "Hello, how can I help?" }] },
        { id: "m3", role: "user", parts: [{ type: "text", text: "Greet me" }] },
      ],
    });
  });

  it("streams the answer as it comes", async () => {
    stubFetch(() => answer("Streamed!"));
    const result = streamText({ model: modelOf(), prompt: "Say it" });
    const chunks: string[] = [];
    for await (const chunk of result.textStream) chunks.push(chunk);
    expect(chunks.join("")).toBe("Streamed!");
    expect(chunks.length).toBeGreaterThan(1);
    expect((await result.usage).outputTokens).toBe(5);
    expect(await result.finishReason).toBe("stop");
  });

  it("warns about the sampling settings the route does not carry and caps the output tokens", async () => {
    const seen = stubFetch(() => answer("Okay"));
    const result = await generateText({
      model: modelOf(),
      prompt: "Hi",
      temperature: 0.2,
      maxOutputTokens: 20_000,
    });
    expect(seen[0]?.body["maxOutputTokens"]).toBe(8192);
    expect(result.warnings?.map((warning) => warning.type)).toEqual(
      expect.arrayContaining(["unsupported", "compatibility"]),
    );
  });

  it("fails generateText on an error part without calling again", async () => {
    const seen = stubFetch(() =>
      events([
        { type: "start", messageId: "msg_2" },
        {
          type: "error",
          errorText: "The AI model could not finish this answer. Try again in a moment.",
        },
        { type: "finish", messageMetadata: { inputTokens: 3, outputTokens: 0, credits: 1 } },
      ]),
    );
    await expect(generateText({ model: modelOf(), prompt: "Hi" })).rejects.toThrow(
      /could not finish this answer/,
    );
    expect(seen).toHaveLength(1);
  });

  it("refuses with the route's code and never the prompt when the cap is reached", async () => {
    stubFetch(() =>
      Response.json(
        { error: { code: "app_ai_cap_reached", message: "Raise the cap" } },
        { status: 402 },
      ),
    );
    const refusal = await generateText({
      model: modelOf(),
      prompt: "a secret prompt",
      maxRetries: 0,
    }).then(
      () => undefined,
      (error: unknown) => error,
    );
    expect(APICallError.isInstance(refusal)).toBe(true);
    expect((refusal as APICallError).statusCode).toBe(402);
    expect((refusal as APICallError).isRetryable).toBe(false);
    expect((refusal as APICallError).data).toEqual({ code: "app_ai_cap_reached" });
    expect(JSON.stringify((refusal as APICallError).requestBodyValues)).not.toContain(
      "a secret prompt",
    );
  });

  it("refuses tools and file parts before any call", async () => {
    const seen = stubFetch(() => answer("never"));
    const model = modelOf();
    await expect(
      model.doGenerate({
        prompt: [{ role: "user", content: [{ type: "text", text: "Hi" }] }],
        tools: [{ type: "function", name: "lookup", inputSchema: { type: "object" } }],
      } as never),
    ).rejects.toBeInstanceOf(UnsupportedFunctionalityError);
    await expect(
      model.doGenerate({
        prompt: [
          {
            role: "user",
            content: [{ type: "file", mediaType: "image/png", data: new Uint8Array([1]) }],
          },
        ],
      } as never),
    ).rejects.toBeInstanceOf(UnsupportedFunctionalityError);
    expect(seen).toHaveLength(0);
  });

  it("fails closed without a call when no base address is configured", async () => {
    const seen = stubFetch(() => answer("never"));
    const driver = new AppServicesModelProvidersDriver(buildConfig(AiConfig));
    const [provider] = driver.drivers();
    if (provider === undefined) throw new Error("expected the app_services provider");
    const model = provider.model("fast", "eu");
    await expect(generateText({ model, prompt: "Hi", maxRetries: 0 })).rejects.toSatisfy(
      (error: unknown) => LoadSettingError.isInstance(error),
    );
    expect(seen).toHaveLength(0);
  });
  it("gives up on a platform that never starts answering at exactly appServicesTimeoutMs", async () => {
    vi.useFakeTimers();
    vi.stubGlobal(
      "fetch",
      (request: Request) =>
        new Promise((_resolve, reject) => {
          request.signal.addEventListener(
            "abort",
            () => reject(new DOMException("The operation was aborted.", "AbortError")),
            { once: true },
          );
        }),
    );
    const failing = generateText({
      model: modelOf({ appServicesTimeoutMs: 5000 }),
      prompt: "Hi",
      maxRetries: 0,
    }).catch((error: unknown) => error);
    await vi.advanceTimersByTimeAsync(5000);
    const error = await failing;
    expect(APICallError.isInstance(error)).toBe(true);
    expect((error as APICallError).message).toContain("did not start answering in time");
  });
});

describe("AiConfig", () => {
  it("has a shape whose defaults equal the shipped schema's", () => {
    const options = new AiOptions();
    expect(options).toBeInstanceOf(Schema);
    expect({ ...options }).toEqual(AI_CONFIG_SCHEMA.parse({}));
  });

  it("takes an http or https base address and a bounded wait", () => {
    for (const url of ["https://apps.acme.example", "http://localhost:8787", ""])
      expect(AI_CONFIG_SCHEMA.parse({ appServicesUrl: url }).appServicesUrl).toBe(url);
    expect(AI_CONFIG_SCHEMA.safeParse({ appServicesUrl: "ftp://acme.example" }).success).toBe(
      false,
    );
    expect(AI_CONFIG_SCHEMA.safeParse({ appServicesTimeoutMs: 999 }).success).toBe(false);
    expect(AI_CONFIG_SCHEMA.safeParse({ appServicesTimeoutMs: 300_001 }).success).toBe(false);
  });
});

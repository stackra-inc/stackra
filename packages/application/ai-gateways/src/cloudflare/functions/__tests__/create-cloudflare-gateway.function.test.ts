/**
 * Stackra file contract:
 * Purpose: unit tests of the Cloudflare gateway over a mocked `fetch`: a settled call reaches the compat endpoint with
 *          the token only in the auth header and is metered in whole cents; a streamed call maps the server-sent
 *          events to text parts and meters the final usage; a stream cut before its finish is metered as cut from the
 *          text that arrived; an HTTP failure is a code.
 * Boundary: test only; no network: `fetch` is a stand-in.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0538 (decisions 29 and 34).
 */
import { describe, expect, it } from "@stackra/testing";

import { costCents } from "#cloudflare/functions/cost-cents.function";
import { createCloudflareGateway } from "#cloudflare/functions/create-cloudflare-gateway.function";
import type { GatewayUsage } from "#cloudflare/types/gateway-usage.type";
import type { V4Model } from "#core/types/v4-model.type";

const prompt = [
  { role: "system" as const, content: "Be brief." },
  { role: "user" as const, content: [{ type: "text" as const, text: "Hi" }] },
];
const prices = { "openai/gpt-4o-mini": { inputCentsPerMillion: 15, outputCentsPerMillion: 60 } };

/** A gateway over `respond`, recording each request and usage. */
function gatewayOf(respond: (body: Record<string, unknown>) => Response) {
  const requests: { url: string; headers: Headers; body: Record<string, unknown> }[] = [];
  const usages: GatewayUsage[] = [];
  const driver = createCloudflareGateway({
    accountId: "acc",
    gateway: "gw",
    token: () => "secret-token",
    prices,
    meter: (usage) => {
      usages.push(usage);
    },
    fetch: (async (url: string, init: RequestInit) => {
      const body = JSON.parse(String(init.body)) as Record<string, unknown>;
      requests.push({ url, headers: new Headers(init.headers), body });
      return respond(body);
    }) as unknown as typeof fetch,
  });
  return { model: driver.model("openai/gpt-4o-mini", "eu") as V4Model, requests, usages };
}

/** An SSE body of `events`, ended or held open. */
function sse(events: readonly string[], end = true): Response {
  const encoder = new TextEncoder();
  return new Response(
    new ReadableStream({
      start(controller) {
        for (const event of events) controller.enqueue(encoder.encode(`data: ${event}\n\n`));
        if (end) controller.close();
      },
    }),
  );
}

describe(createCloudflareGateway, () => {
  it("answers a settled call and meters it in whole cents", async () => {
    const { model, requests, usages } = gatewayOf(() =>
      Response.json({
        choices: [{ message: { content: "Hello" } }],
        usage: { prompt_tokens: 1000, completion_tokens: 500 },
      }),
    );
    const result = await model.doGenerate({ prompt, maxOutputTokens: 50 });
    expect(result.content).toEqual([{ type: "text", text: "Hello" }]);
    expect(requests[0]?.url).toBe(
      "https://gateway.ai.cloudflare.com/v1/acc/gw/compat/chat/completions",
    );
    expect(requests[0]?.headers.get("cf-aig-authorization")).toBe("Bearer secret-token");
    expect(requests[0]?.body).toMatchObject({
      model: "openai/gpt-4o-mini",
      max_tokens: 50,
      messages: [
        { role: "system", content: "Be brief." },
        { role: "user", content: "Hi" },
      ],
    });
    expect(JSON.stringify(requests[0]?.body)).not.toContain("secret-token");
    expect(usages).toEqual([
      {
        provider: "cloudflare",
        model: "openai/gpt-4o-mini",
        region: "eu",
        inputTokens: 1000,
        outputTokens: 500,
        costCents: 1,
        cut: false,
      },
    ]);
  });

  it("streams text parts and meters the final usage", async () => {
    const { model, usages } = gatewayOf(() =>
      sse([
        JSON.stringify({ choices: [{ delta: { content: "Hel" } }] }),
        JSON.stringify({ choices: [{ delta: { content: "lo" } }] }),
        JSON.stringify({ choices: [], usage: { prompt_tokens: 10, completion_tokens: 2 } }),
        "[DONE]",
      ]),
    );
    const { stream } = await model.doStream({ prompt });
    const parts: { type: string; delta?: string }[] = [];
    for await (const part of stream as unknown as AsyncIterable<{ type: string; delta?: string }>)
      parts.push(part);
    expect(parts.map((part) => part.type)).toEqual([
      "stream-start",
      "text-start",
      "text-delta",
      "text-delta",
      "text-end",
      "finish",
    ]);
    expect(usages[0]).toMatchObject({ inputTokens: 10, outputTokens: 2, cut: false });
  });

  it("meters a stream cut before its finish from the text that arrived", async () => {
    const { model, usages } = gatewayOf(() =>
      sse([JSON.stringify({ choices: [{ delta: { content: "12345678" } }] })], false),
    );
    const { stream } = await model.doStream({ prompt });
    const reader = stream.getReader();
    await reader.read();
    await reader.read();
    await reader.read();
    await reader.cancel();
    expect(usages).toEqual([expect.objectContaining({ outputTokens: 2, cut: true })]);
  });

  it("turns an HTTP failure into a code, and prices whole cents", async () => {
    const { model } = gatewayOf(() => new Response(null, { status: 429 }));
    await expect(model.doGenerate({ prompt })).rejects.toMatchObject({ code: "gateway_http_429" });
    expect(costCents(undefined, 10, 10)).toBe(0);
    expect(costCents({ inputCentsPerMillion: 1, outputCentsPerMillion: 1 }, 1, 0)).toBe(1);
  });
});

/**
 * Stackra file contract:
 * Purpose: unit tests of the Cloudflare gateway over a mocked `fetch`: a settled call reaches the compat endpoint with
 *          the token only in the auth header, keeps its finish reason and is metered in millionths of a cent; a
 *          streamed call maps the events (the last one even without its blank line) and meters the reported usage; a
 *          stream cut before its finish bills its input from the prompt and its output from what arrived, Arabic
 *          included; a bad or error frame fails with a code and closes the connection; a tool turn and a 4xx are not
 *          provider faults; a meter failure keeps the answer; malformed ids and plain-http base URLs are refused.
 * Boundary: test only; no network: `fetch` is a stand-in.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0538 (decisions 29 and 34).
 */
import { describe, expect, it } from "@stackra/testing";

import { costMicroCents } from "#cloudflare/functions/cost-micro-cents.function";
import { createCloudflareGateway } from "#cloudflare/functions/create-cloudflare-gateway.function";
import type { GatewayUsage } from "#cloudflare/types/gateway-usage.type";
import { estimateTokens } from "#core/functions/estimate-tokens.function";
import type { V4Model } from "#core/types/v4-model.type";

const prompt = [
  { role: "system" as const, content: "Be brief." },
  { role: "user" as const, content: [{ type: "text" as const, text: "Hi" }] },
];
const prices = { "openai/gpt-4o-mini": { inputCentsPerMillion: 15, outputCentsPerMillion: 60 } };

/** A gateway over `respond`, recording each request, usage and meter failure. */
function gatewayOf(respond: () => Response, meterFails = false) {
  const requests: { url: string; headers: Headers; body: Record<string, unknown> }[] = [];
  const usages: GatewayUsage[] = [];
  const failed: GatewayUsage[] = [];
  let cancelled = false;
  const driver = createCloudflareGateway({
    accountId: "acc",
    gateway: "gw",
    token: () => "secret-token",
    prices,
    meter: (usage) => {
      if (meterFails) throw new Error("meter down");
      usages.push(usage);
    },
    onMeterFailure: (usage) => failed.push(usage),
    fetch: (async (url: string, init: RequestInit) => {
      requests.push({
        url,
        headers: new Headers(init.headers),
        body: JSON.parse(String(init.body)) as Record<string, unknown>,
      });
      const response = respond();
      const body = response.body;
      if (body === null) return response;
      const reader = body.getReader();
      return new Response(
        new ReadableStream({
          pull: async (controller) => {
            const next = await reader.read();
            if (next.done) controller.close();
            else controller.enqueue(next.value);
          },
          cancel: () => {
            cancelled = true;
          },
        }),
        { status: response.status },
      );
    }) as unknown as typeof fetch,
  });
  return {
    model: driver.model("openai/gpt-4o-mini", "eu") as V4Model,
    requests,
    usages,
    failed,
    isCancelled: () => cancelled,
  };
}

/** An SSE body of `raw` text, ended or held open. */
function sse(raw: string, end = true): Response {
  return new Response(
    new ReadableStream({
      start(controller) {
        controller.enqueue(new TextEncoder().encode(raw));
        if (end) controller.close();
      },
    }),
  );
}

/** Every part of a stream. */
async function partsOf(stream: ReadableStream<unknown>): Promise<{ type: string }[]> {
  const parts: { type: string }[] = [];
  for await (const part of stream as unknown as AsyncIterable<{ type: string }>) parts.push(part);
  return parts;
}

describe(createCloudflareGateway, () => {
  it("answers a settled call with its finish reason, metered in millionths of a cent", async () => {
    const { model, requests, usages } = gatewayOf(() =>
      Response.json({
        choices: [{ message: { content: "Hello" }, finish_reason: "length" }],
        usage: { prompt_tokens: 1000, completion_tokens: 500 },
      }),
    );
    const result = await model.doGenerate({ prompt, maxOutputTokens: 50 });
    expect(result.content).toEqual([{ type: "text", text: "Hello" }]);
    expect(result.finishReason).toEqual({ unified: "length", raw: "length" });
    expect(requests[0]?.url).toBe(
      "https://gateway.ai.cloudflare.com/v1/acc/gw/compat/chat/completions",
    );
    expect(requests[0]?.headers.get("cf-aig-authorization")).toBe("Bearer secret-token");
    expect(JSON.stringify(requests[0]?.body)).not.toContain("secret-token");
    expect(usages).toEqual([
      {
        provider: "cloudflare",
        model: "openai/gpt-4o-mini",
        region: "eu",
        inputTokens: 1000,
        outputTokens: 500,
        costMicroCents: 45_000,
        estimated: false,
        cut: false,
      },
    ]);
  });

  it("streams text parts, reads a last frame with no blank line, and meters the reported usage", async () => {
    const { model, usages } = gatewayOf(() =>
      sse(
        `data: ${JSON.stringify({ choices: [{ delta: { content: "Hel" } }] })}\n\n` +
          `data: ${JSON.stringify({ choices: [{ delta: { content: "lo" }, finish_reason: "stop" }] })}\r\n\r\n` +
          `data: ${JSON.stringify({ choices: [], usage: { prompt_tokens: 10, completion_tokens: 2 } })}`,
      ),
    );
    const parts = await partsOf((await model.doStream({ prompt })).stream);
    expect(parts.map((part) => part.type)).toEqual([
      "stream-start",
      "text-start",
      "text-delta",
      "text-delta",
      "text-end",
      "finish",
    ]);
    expect(usages[0]).toMatchObject({
      inputTokens: 10,
      outputTokens: 2,
      estimated: false,
      cut: false,
    });
  });

  it("reads frames split across chunks, a multi-byte character included", async () => {
    const raw = `data: ${JSON.stringify({ choices: [{ delta: { content: "مرحبا" } }] })}\n\ndata: [DONE]\n\n`;
    const bytes = new TextEncoder().encode(raw);
    const { model } = gatewayOf(
      () =>
        new Response(
          new ReadableStream({
            start(controller) {
              // Split inside the JSON and inside an Arabic letter's two bytes.
              controller.enqueue(bytes.slice(0, 31));
              controller.enqueue(bytes.slice(31));
              controller.close();
            },
          }),
        ),
    );
    const parts = (await partsOf((await model.doStream({ prompt })).stream)) as {
      type: string;
      delta?: string;
    }[];
    expect(
      parts
        .filter((part) => part.type === "text-delta")
        .map((part) => part.delta)
        .join(""),
    ).toBe("مرحبا");
  });

  it("bills a cut stream's input from the prompt and its output from what arrived, Arabic included", async () => {
    const arabic = "مرحبا بك";
    const { model, usages } = gatewayOf(() =>
      sse(`data: ${JSON.stringify({ choices: [{ delta: { content: arabic } }] })}\n\n`, false),
    );
    const reader = (await model.doStream({ prompt })).stream.getReader();
    for (let read = 0; read < 3; read += 1) await reader.read();
    await reader.cancel();
    const input = estimateTokens("Be brief.\nHi");
    const output = estimateTokens(arabic);
    expect(output).toBe(8);
    expect(usages).toEqual([
      expect.objectContaining({
        inputTokens: input,
        outputTokens: output,
        costMicroCents: input * 15 + output * 60,
        estimated: true,
        cut: true,
      }),
    ]);
  });

  it("fails a bad or error frame with a code, closes the connection, and keeps text out of the error", async () => {
    for (const frame of [
      "data: {not json Ana's secret\n\n",
      `data: ${JSON.stringify({ error: { message: "Ana's secret" } })}\n\n`,
    ]) {
      const { model, usages, isCancelled } = gatewayOf(() => sse(frame, false));
      const failure = partsOf((await model.doStream({ prompt })).stream);
      await expect(failure).rejects.toMatchObject({
        code: expect.stringMatching(/^gateway_(bad_frame|stream_error)$/),
      });
      await failure.catch((error: Error) => expect(error.message).not.toContain("secret"));
      expect(isCancelled()).toBe(true);
      expect(usages[0]?.cut).toBe(true);
    }
  });

  it("refuses a tool turn and treats a 4xx as no provider fault, a 5xx as one", async () => {
    const { model, requests } = gatewayOf(() => new Response(null, { status: 400 }));
    await expect(
      model.doGenerate({
        prompt,
        tools: [{ type: "function", name: "x", inputSchema: {} }],
      } as never),
    ).rejects.toMatchObject({
      code: "tools_not_supported",
      fault: false,
    });
    expect(requests).toHaveLength(0);
    await expect(model.doGenerate({ prompt })).rejects.toMatchObject({
      code: "gateway_http_400",
      fault: false,
    });
    const down = gatewayOf(() => new Response(null, { status: 503 }));
    await expect(down.model.doGenerate({ prompt })).rejects.toMatchObject({
      code: "gateway_http_503",
      fault: true,
    });
  });

  it("keeps the answer when the meter fails, and reports it once", async () => {
    const { model, failed } = gatewayOf(
      () =>
        Response.json({
          choices: [{ message: { content: "Hello" } }],
          usage: { prompt_tokens: 1, completion_tokens: 1 },
        }),
      true,
    );
    expect((await model.doGenerate({ prompt })).content).toEqual([{ type: "text", text: "Hello" }]);
    expect(failed).toHaveLength(1);
  });

  it("refuses malformed ids and a plain-http base URL, and prices exactly", () => {
    const base = { gateway: "gw", token: () => "t", prices, meter: () => undefined };
    expect(() => createCloudflareGateway({ ...base, accountId: "../x" })).toThrow(RangeError);
    expect(() =>
      createCloudflareGateway({ ...base, accountId: "acc", baseUrl: "http://evil.example" }),
    ).toThrow(RangeError);
    expect(costMicroCents(undefined, 10, 10)).toBe(0);
    expect(costMicroCents({ inputCentsPerMillion: 1, outputCentsPerMillion: 2 }, 3, 4)).toBe(11);
  });
});

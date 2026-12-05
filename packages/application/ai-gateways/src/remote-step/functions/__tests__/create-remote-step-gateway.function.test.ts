/**
 * Stackra file contract:
 * Purpose: unit tests of the remote step: a signed step reaches the worker's handler, which verifies it, runs it and
 *          answers signed and bound to the request, and the gateway accepts it; a replayed request is refused; an
 *          answer swapped between two users' requests is refused; a tampered, late, oversized or unknown-key request
 *          is refused without running; a failing runner is a bare 500.
 * Boundary: test only; the gateway's `fetch` calls the handler in process, no network.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0538 (decision 29).
 */
import { describe, expect, it } from "@stackra/testing";

import type { V4Model } from "#core/types/v4-model.type";
import { REMOTE_STEP_WIRE } from "#remote-step/constants/remote-step-wire.constant";
import { createRemoteStepGateway } from "#remote-step/functions/create-remote-step-gateway.function";
import { createRemoteStepHandler } from "#remote-step/functions/create-remote-step-handler.function";
import { memoryClaim } from "#remote-step/functions/memory-claim.function";
import type { RemoteStep } from "#remote-step/types/remote-step.type";

const prompt = (text: string) => [
  { role: "user" as const, content: [{ type: "text" as const, text }] },
];
const NOW = 1_733_389_200_000;
const STEP_URL = "https://steps.example.com/run";

const keyOf = () =>
  globalThis.crypto.subtle.generateKey({ name: "HMAC", hash: "SHA-256" }, false, [
    "sign",
    "verify",
  ]);

/** A handler that echoes the step's last message, and the requests it was sent. */
async function workerOf(key: CryptoKey) {
  const seen: Request[] = [];
  const steps: RemoteStep[] = [];
  const handler = createRemoteStepHandler({
    keys: { k1: key },
    claim: memoryClaim(() => NOW),
    now: () => NOW,
    run: async (step) => {
      steps.push(step);
      if (step.messages.at(-1)?.content === "fail") throw new Error("secret text");
      return {
        text: `Echo ${step.messages.at(-1)?.content ?? ""}`,
        inputTokens: 3,
        outputTokens: 2,
      };
    },
  });
  const fetcher = (async (url: string, init: RequestInit) => {
    seen.push(new Request(url, init));
    return handler(new Request(url, init));
  }) as unknown as typeof fetch;
  return { handler, fetcher, seen, steps };
}

describe(createRemoteStepGateway, () => {
  it("runs a signed step and accepts its bound answer, settled or streamed", async () => {
    const key = await keyOf();
    const worker = await workerOf(key);
    const model = createRemoteStepGateway({
      url: STEP_URL,
      kid: "k1",
      key,
      now: () => NOW,
      fetch: worker.fetcher,
    }).model("local/llama", "eu") as V4Model;
    const result = await model.doGenerate({ prompt: prompt("Hi"), maxOutputTokens: 20 });
    expect(result.content).toEqual([{ type: "text", text: "Echo Hi" }]);
    expect(worker.steps[0]).toEqual({
      v: 1,
      model: "local/llama",
      region: "eu",
      messages: [{ role: "user", content: "Hi" }],
      maxOutputTokens: 20,
    });
    const parts: { type: string }[] = [];
    for await (const part of (await model.doStream({ prompt: prompt("Hi") }))
      .stream as unknown as AsyncIterable<{ type: string }>)
      parts.push(part);
    expect(parts.map((part) => part.type)).toEqual([
      "stream-start",
      "text-start",
      "text-delta",
      "text-end",
      "finish",
    ]);
  });

  it("refuses a replayed request, and an answer swapped between two users' requests", async () => {
    const key = await keyOf();
    const worker = await workerOf(key);
    const model = createRemoteStepGateway({
      url: STEP_URL,
      kid: "k1",
      key,
      now: () => NOW,
      fetch: worker.fetcher,
    }).model("m", "eu") as V4Model;
    await model.doGenerate({ prompt: prompt("Ana's question") });
    const captured = worker.seen[0] as Request;
    expect((await worker.handler(captured.clone())).status).toBe(401);
    // The worker answers Bob's request with the answer it gave Ana.
    const anaAnswer = await worker.handler(
      new Request(captured.url, {
        method: "POST",
        headers: captured.headers,
        body: await captured.clone().text(),
      }),
    );
    expect(anaAnswer.status).toBe(401);
    const recorded: Response[] = [];
    const recording = (async (url: string, init: RequestInit) => {
      const answer = await worker.handler(new Request(url, init));
      recorded.push(answer.clone());
      return answer;
    }) as unknown as typeof fetch;
    const first = createRemoteStepGateway({
      url: STEP_URL,
      kid: "k1",
      key,
      now: () => NOW,
      fetch: recording,
    }).model("m", "eu") as V4Model;
    await first.doGenerate({ prompt: prompt("Ana") });
    const swapped = (async () => (recorded[0] as Response).clone()) as unknown as typeof fetch;
    const bob = createRemoteStepGateway({
      url: STEP_URL,
      kid: "k1",
      key,
      now: () => NOW,
      fetch: swapped,
    }).model("m", "eu") as V4Model;
    await expect(bob.doGenerate({ prompt: prompt("Bob") })).rejects.toMatchObject({
      code: "bad_signature",
    });
  });

  it("refuses a tampered, late, oversized or unknown-key request without running it, and hides a runner failure", async () => {
    const key = await keyOf();
    const worker = await workerOf(key);
    const model = createRemoteStepGateway({
      url: STEP_URL,
      kid: "k1",
      key,
      now: () => NOW,
      fetch: worker.fetcher,
    }).model("m", "eu") as V4Model;
    await model.doGenerate({ prompt: prompt("Hi") });
    const captured = worker.seen[0] as Request;
    const body = await captured.clone().text();
    const sent = (headers: Record<string, string>, payload = body, url = captured.url) => {
      const merged = new Headers(captured.headers);
      for (const [name, value] of Object.entries(headers)) merged.set(name, value);
      merged.set(REMOTE_STEP_WIRE.nonceHeader, "f".repeat(32));
      return worker.handler(new Request(url, { method: "POST", headers: merged, body: payload }));
    };
    expect((await sent({}, body.replace("Hi", "Ho"))).status).toBe(401);
    expect((await sent({}, body, "https://steps.example.com/other")).status).toBe(401);
    expect((await sent({ [REMOTE_STEP_WIRE.kidHeader]: "k9" })).status).toBe(401);
    expect((await sent({ "content-length": String(2_000_000) })).status).toBe(413);
    // A chunked body with no length is abandoned once it passes the cap.
    let pulled = 0;
    const chunked = new ReadableStream<Uint8Array>({
      pull(controller) {
        pulled += 1;
        controller.enqueue(new Uint8Array(400_000));
      },
    });
    const headers = new Headers(captured.headers);
    headers.delete("content-length");
    const huge = await worker.handler(
      new Request(captured.url, {
        method: "POST",
        headers,
        body: chunked,
        duplex: "half",
      } as RequestInit),
    );
    expect(huge.status).toBe(413);
    expect(pulled).toBeLessThan(10);
    const late = createRemoteStepGateway({
      url: STEP_URL,
      kid: "k1",
      key,
      now: () => NOW - 400_000,
      fetch: worker.fetcher,
    }).model("m", "eu") as V4Model;
    await expect(late.doGenerate({ prompt: prompt("Hi") })).rejects.toMatchObject({
      code: "gateway_http_401",
    });
    await expect(model.doGenerate({ prompt: prompt("fail") })).rejects.toMatchObject({
      code: "gateway_http_500",
    });
    expect(worker.steps).toHaveLength(2);
  });
});

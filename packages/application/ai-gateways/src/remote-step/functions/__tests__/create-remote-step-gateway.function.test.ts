/**
 * Stackra file contract:
 * Purpose: unit tests of the remote step: a signed step reaches the worker's handler, which verifies it, runs it and
 *          answers signed, and the gateway accepts the answer; a tampered or late request is refused 401 without
 *          running; an answer signed with another key is refused as `bad_signature`; a stream is the settled answer.
 * Boundary: test only; the gateway's `fetch` calls the handler in process, no network.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0538 (decision 29).
 */
import { describe, expect, it } from "@stackra/testing";

import type { V4Model } from "#core/types/v4-model.type";
import { REMOTE_STEP_WIRE } from "#remote-step/constants/remote-step-wire.constant";
import { createRemoteStepGateway } from "#remote-step/functions/create-remote-step-gateway.function";
import { createRemoteStepHandler } from "#remote-step/functions/create-remote-step-handler.function";
import { stepSignature } from "#remote-step/functions/step-signature.function";
import type { RemoteStep } from "#remote-step/types/remote-step.type";

const prompt = [{ role: "user" as const, content: [{ type: "text" as const, text: "Hi" }] }];
const NOW = 1_733_389_200_000;

const keyOf = () =>
  globalThis.crypto.subtle.generateKey({ name: "HMAC", hash: "SHA-256" }, false, [
    "sign",
    "verify",
  ]);

describe(createRemoteStepGateway, () => {
  it("runs a signed step on the worker and accepts its signed answer, settled or streamed", async () => {
    const key = await keyOf();
    const steps: RemoteStep[] = [];
    const handler = createRemoteStepHandler({
      keys: { k1: key },
      now: () => NOW,
      run: async (step) => {
        steps.push(step);
        return { text: "Remote hello", inputTokens: 3, outputTokens: 2 };
      },
    });
    const driver = createRemoteStepGateway({
      url: "https://steps.example.com/run",
      kid: "k1",
      key,
      now: () => NOW,
      fetch: ((url: string, init: RequestInit) =>
        handler(new Request(url, init))) as unknown as typeof fetch,
    });
    const model = driver.model("local/llama", "eu") as V4Model;
    const result = await model.doGenerate({ prompt, maxOutputTokens: 20 });
    expect(result.content).toEqual([{ type: "text", text: "Remote hello" }]);
    expect(steps[0]).toEqual({
      v: 1,
      model: "local/llama",
      region: "eu",
      messages: [{ role: "user", content: "Hi" }],
      maxOutputTokens: 20,
    });
    const parts: { type: string }[] = [];
    for await (const part of (await model.doStream({ prompt })).stream as unknown as AsyncIterable<{
      type: string;
    }>)
      parts.push(part);
    expect(parts.map((part) => part.type)).toEqual([
      "stream-start",
      "text-start",
      "text-delta",
      "text-end",
      "finish",
    ]);
  });

  it("refuses a tampered, late or unknown-key request without running it", async () => {
    const key = await keyOf();
    let runs = 0;
    const handler = createRemoteStepHandler({
      keys: { k1: key },
      now: () => NOW,
      run: async () => {
        runs += 1;
        return { text: "", inputTokens: 0, outputTokens: 0 };
      },
    });
    const body = JSON.stringify({ v: 1, model: "m", region: "eu", messages: [] });
    const signed = async (time: number, kid = "k1", sent = body) =>
      handler(
        new Request("https://steps.example.com/run", {
          method: "POST",
          headers: {
            [REMOTE_STEP_WIRE.kidHeader]: kid,
            [REMOTE_STEP_WIRE.timeHeader]: String(time),
            [REMOTE_STEP_WIRE.signatureHeader]: await stepSignature(key, String(time), body),
          },
          body: sent,
        }),
      );
    expect((await signed(NOW / 1000)).status).toBe(200);
    expect((await signed(NOW / 1000, "k1", body.replace("eu", "us"))).status).toBe(401);
    expect((await signed(NOW / 1000 - 400)).status).toBe(401);
    expect((await signed(NOW / 1000, "k9")).status).toBe(401);
    expect((await handler(new Request("https://steps.example.com/run"))).status).toBe(405);
    expect(runs).toBe(1);
  });

  it("refuses an answer signed with another key", async () => {
    const ours = await keyOf();
    const theirs = await keyOf();
    const handler = createRemoteStepHandler({
      keys: { k1: ours },
      now: () => NOW,
      run: async () => ({ text: "x", inputTokens: 0, outputTokens: 0 }),
    });
    const forged = (async (url: string, init: RequestInit) => {
      const real = await handler(new Request(url, init));
      const text = await real.text();
      const headers = new Headers(real.headers);
      headers.set(
        REMOTE_STEP_WIRE.signatureHeader,
        await stepSignature(theirs, headers.get(REMOTE_STEP_WIRE.timeHeader) ?? "", text),
      );
      return new Response(text, { status: 200, headers });
    }) as unknown as typeof fetch;
    const driver = createRemoteStepGateway({
      url: "https://steps.example.com/run",
      kid: "k1",
      key: ours,
      now: () => NOW,
      fetch: forged,
    });
    await expect((driver.model("m", "eu") as V4Model).doGenerate({ prompt })).rejects.toMatchObject(
      { code: "bad_signature" },
    );
  });
});

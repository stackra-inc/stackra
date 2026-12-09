/**
 * Stackra file contract:
 * Purpose: unit tests of `HttpWebhookSenderDriver`: one `POST` of the exact body with the signed headers, no redirect
 *          followed, the endpoint's status answered whatever it is, a network failure rejected as
 *          `UpstreamUnreachableError`, the job's signal passed on, and a hanging endpoint refused with
 *          `RequestTimedOutError` at exactly the configured `deliveryTimeout`.
 * Boundary: test only; `fetch` is stubbed (it receives one `Request`), so no request leaves the process, and fake timers
 *           stand in for the wait.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0224 (decision 3); ADR 0142; ADR 0260 (amendment 2026-12-09, STA-3923).
 */
import { buildConfig } from "@stackra/config";
import { kindOf } from "@stackra/container";
import { Duration } from "@stackra/contracts";
import { isRefusal } from "@stackra/errors";
import { afterEach, describe, expect, it } from "@stackra/testing";
import { RequestTimedOutError, UpstreamUnreachableError } from "@stackra/transport";
import { vi } from "vitest";

import { WebhooksConfig } from "#config/webhooks.config";
import { WebhookSender } from "#contracts/index";
import { HttpWebhookSenderDriver } from "#core/drivers/http-webhook-sender.driver";

const REQUEST = {
  url: "https://hooks.acme.example/in",
  headers: {
    "content-type": "application/json",
    "webhook-id": "evt_1",
    "webhook-timestamp": "1614265330",
    "webhook-signature": "v1,abc",
  },
  body: '{"type":"orders.order.paid.v1"}',
};

/** The driver over the default configuration. */
const driver = (values: Record<string, unknown> = {}): HttpWebhookSenderDriver =>
  new HttpWebhookSenderDriver(buildConfig(WebhooksConfig, { values }));

/** The error `promise` rejects with. */
const rejectionOf = (promise: Promise<unknown>): Promise<unknown> =>
  promise.then(
    () => {
      throw new Error("expected a rejection");
    },
    (error: unknown) => error,
  );

/** Answers `fetch` with `answer`, recording every request it receives. */
function stubFetch(answer: Response | Error) {
  const calls: Request[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (request: Request) => {
      calls.push(request);
      if (answer instanceof Error) throw answer;
      return answer;
    }),
  );
  return calls;
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe(HttpWebhookSenderDriver, () => {
  it("is the http driver of WebhookSender", () => {
    expect(driver()).toBeInstanceOf(WebhookSender);
    expect(kindOf(HttpWebhookSenderDriver)?.options).toEqual({ port: WebhookSender });
  });

  it("posts the exact body with the signed headers and follows no redirect", async () => {
    const calls = stubFetch(new Response(null, { status: 204 }));
    await expect(driver().send(REQUEST)).resolves.toBe(204);
    expect(calls).toHaveLength(1);
    const [request] = calls;
    expect(request?.url).toBe(REQUEST.url);
    expect(request?.method).toBe("POST");
    expect(await request?.text()).toBe(REQUEST.body);
    for (const [name, value] of Object.entries(REQUEST.headers))
      expect(request?.headers.get(name)).toBe(value);
    expect(request?.redirect).toBe("manual");
  });

  it("answers a failure status as it came, and sends it once", async () => {
    const calls = stubFetch(new Response("down", { status: 503 }));
    await expect(driver().send(REQUEST)).resolves.toBe(503);
    // the queue owns the retries: one attempt, whatever the status
    expect(calls).toHaveLength(1);
  });

  it("rejects when the endpoint does not answer", async () => {
    stubFetch(new TypeError("fetch failed"));
    const error = await rejectionOf(driver().send(REQUEST));
    expect(isRefusal(error, UpstreamUnreachableError)).toBe(true);
  });

  it("aborts with the job's signal", async () => {
    const calls = stubFetch(new Response(null, { status: 200 }));
    const job = new AbortController();
    await driver().send({ ...REQUEST, signal: job.signal });
    job.abort();
    expect(calls[0]?.signal.aborted).toBe(true);
  });

  it("times out a hanging endpoint at the configured deliveryTimeout", async () => {
    vi.useFakeTimers();
    vi.stubGlobal(
      "fetch",
      (request: Request) =>
        new Promise((_, reject) => {
          request.signal.addEventListener(
            "abort",
            () => reject(new DOMException("The operation was aborted.", "AbortError")),
            { once: true },
          );
        }),
    );
    const pending = rejectionOf(driver({ deliveryTimeout: Duration.seconds(4) }).send(REQUEST));
    await vi.advanceTimersByTimeAsync(4000);
    const error = await pending;
    expect(isRefusal(error, RequestTimedOutError)).toBe(true);
  });
});

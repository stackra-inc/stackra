/**
 * Stackra file contract:
 * Purpose: unit tests of `HttpWebhookSenderDriver`: one `POST` of the exact body with the signed headers through the
 *          egress guard, to the address the guard checked, no redirect followed, the endpoint's status answered
 *          whatever it is, and a network failure rejected; a receiver on a private, metadata or internal host, or on a
 *          name that resolves to 10.0.0.1, is refused before anything is sent, unless the platform trusts that host.
 * Boundary: test only; a fake egress runtime answers DNS and records each request, so nothing is resolved or sent.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0224 (decision 3); ADR 0142; ADR 0546 (decision 6).
 */
import { kindOf } from "@stackra/container";
import { setEgressRuntime } from "@stackra/egress";
import type { EgressAddress } from "@stackra/egress";
import { fakeEgressRuntime } from "@stackra/egress/testing";
import { afterEach, describe, expect, it } from "@stackra/testing";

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

/** DNS as the tests see it. */
const DNS = {
  "hooks.acme.example": ["93.184.215.14"],
  "rebind.acme.example": ["10.0.0.1"],
  "hooks.receivers.internal": ["10.2.0.7"],
};

/** One request as the runtime received it. */
interface Sent {
  readonly request: Request;
  readonly address: EgressAddress | undefined;
  readonly body: string;
}

/** Answers every request with `answer` through a fake runtime, recording each one. */
function answerWith(answer: Response | Error): Sent[] {
  const sent: Sent[] = [];
  setEgressRuntime(
    fakeEgressRuntime(DNS, async (request, address) => {
      sent.push({ request, address, body: await request.clone().text() });
      if (answer instanceof Error) throw answer;
      return answer;
    }),
  );
  return sent;
}

afterEach(() => {
  setEgressRuntime(undefined);
});

describe(HttpWebhookSenderDriver, () => {
  it("is the http driver of WebhookSender", () => {
    expect(new HttpWebhookSenderDriver()).toBeInstanceOf(WebhookSender);
    expect(kindOf(HttpWebhookSenderDriver)?.options).toEqual({ port: WebhookSender });
  });

  it("posts the exact body with the signed headers to the checked address and follows no redirect", async () => {
    const sent = answerWith(new Response(null, { status: 204 }));
    await expect(new HttpWebhookSenderDriver().send(REQUEST)).resolves.toBe(204);
    expect(sent).toHaveLength(1);
    const [first] = sent;
    expect(first?.request.url).toBe(REQUEST.url);
    expect(first?.request.method).toBe("POST");
    expect(first?.request.redirect).toBe("manual");
    expect(Object.fromEntries(first?.request.headers ?? [])).toEqual(REQUEST.headers);
    expect(first?.body).toBe(REQUEST.body);
    expect(first?.address).toEqual({ address: "93.184.215.14", family: 4 });
  });

  it("answers a failure status and a redirect as they came", async () => {
    answerWith(new Response("down", { status: 503 }));
    await expect(new HttpWebhookSenderDriver().send(REQUEST)).resolves.toBe(503);
    answerWith(
      new Response(null, { status: 302, headers: { location: "https://elsewhere.example/" } }),
    );
    await expect(new HttpWebhookSenderDriver().send(REQUEST)).resolves.toBe(302);
  });

  it("rejects when the endpoint does not answer", async () => {
    answerWith(new TypeError("fetch failed"));
    await expect(new HttpWebhookSenderDriver().send(REQUEST)).rejects.toThrow("fetch failed");
  });

  it("refuses a private, metadata or internal receiver before sending anything", async () => {
    const sent = answerWith(new Response(null, { status: 200 }));
    for (const url of [
      "https://127.0.0.1/in",
      "https://169.254.169.254/latest/meta-data/",
      "https://x.internal/in",
      "https://rebind.acme.example/in",
    ])
      await expect(
        new HttpWebhookSenderDriver().send({ ...REQUEST, url }),
        url,
      ).rejects.toMatchObject({
        code: "egress_refused",
      });
    expect(sent).toEqual([]);
  });

  it("sends to a receiver the platform trusts on its private network", async () => {
    class TrustingConfig extends WebhooksConfig {
      override trustedHosts = ["*.receivers.internal"];
    }
    const sent = answerWith(new Response(null, { status: 200 }));
    const url = "https://hooks.receivers.internal/in";
    await expect(
      new HttpWebhookSenderDriver(new TrustingConfig()).send({ ...REQUEST, url }),
    ).resolves.toBe(200);
    expect(sent[0]?.address).toEqual({ address: "10.2.0.7", family: 4 });
  });

  it("aborts with the job's signal", async () => {
    const sent = answerWith(new Response(null, { status: 200 }));
    const job = new AbortController();
    await new HttpWebhookSenderDriver().send({ ...REQUEST, signal: job.signal });
    job.abort();
    expect(sent[0]?.request.signal.aborted).toBe(true);
  });
});

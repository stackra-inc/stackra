/**
 * Stackra file contract:
 * Purpose: unit tests of the `app_services` `MailTransport` (STA-3635): one POST to `<appServicesUrl>/api/app-services/
 *          email/send` with the configured kind, the subject, both bodies and the reply address, the idempotency key as
 *          `Idempotency-Key` and no credential; the platform's message id is the answer; a trailing slash on the base
 *          is ignored; an empty HTML body is left out; the platform's own unsubscribe headers are dropped, while copies,
 *          attachments and other headers are refused before any call; a held address is `RecipientSuppressedError`;
 *          408, 429 and 5xx (with `Retry-After`) and a lost connection are `ProviderUnavailableError`; another 4xx is
 *          `ProviderRefusedError` with the platform's code only; an unreadable answer is refused; an empty base address
 *          fails closed without a call; a platform that never answers is `ProviderUnavailableError` (reason `timeout`) at
 *          exactly `appServicesTimeoutMs`.
 * Boundary: test only; `fetch` is a stub that receives one `Request`, records it and answers what the test says; no
 *           network, and fake timers stand in for the wait of the timeout test.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0269 (tests import @stackra/testing); STA-3635; ADR 0260
 *                     (amendment 2026-12-09, STA-3923).
 */
import { buildConfig } from "@stackra/config";
import { ProviderRefusedError, ProviderUnavailableError } from "@stackra/integrations";
import { afterEach, describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { NotificationsConfig } from "#config/notifications.config";
import type { OutboundMail } from "#contracts/types/outbound-mail.type";
import { AppServicesMailTransportDriver } from "#core/drivers/app-services-mail-transport.driver";
import { MailFeatureUnsupportedError } from "#core/errors/mail-feature-unsupported.error";
import { RecipientSuppressedError } from "#core/errors/recipient-suppressed.error";

/** The platform's base address in these tests. */
const BASE = "https://apps.acme.example";

/** A rendered mail with only the parts the route carries. */
const MAIL = {
  to: "ada@acme.example",
  from: "noreply@acme.example",
  subject: "Your receipt",
  html: "<p>Thanks</p>",
  text: "Thanks",
} as OutboundMail;

/** One recorded request: its URL, headers and parsed body. */
interface Seen {
  readonly url: string;
  readonly headers: Headers;
  readonly body: Record<string, unknown>;
}

/** Stubs `fetch` with `answer`, recording each request in the returned list. */
function stubFetch(answer: () => Response | Promise<Response>): Seen[] {
  const seen: Seen[] = [];
  // outboundFetch hands the platform one Request.
  vi.stubGlobal("fetch", async (request: Request) => {
    seen.push({
      url: request.url,
      headers: request.headers,
      body: (await request.json()) as Record<string, unknown>,
    });
    return answer();
  });
  return seen;
}

/** A JSON answer with `status`. */
const json = (status: number, body: unknown, headers: Record<string, string> = {}): Response =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", ...headers },
  });

/** The driver over `values` on top of the base address. */
const transportOf = (values: Record<string, unknown> = {}) =>
  new AppServicesMailTransportDriver(
    buildConfig(NotificationsConfig, { values: { appServicesUrl: BASE, ...values } }),
  );

/** The refusal `promise` rejects with. */
const refusalOf = async (promise: Promise<unknown>): Promise<unknown> =>
  promise.then(
    () => {
      throw new Error("expected a refusal");
    },
    (error: unknown) => error,
  );

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("AppServicesMailTransportDriver", () => {
  it("posts the mail with its kind and idempotency key and answers the platform's id", async () => {
    const seen = stubFetch(() => json(200, { messageId: "msg_1", status: "queued" }));
    const id = await transportOf({ appServicesMailKind: "receipt" }).send(
      { ...MAIL, replyTo: "help@acme.example" } as OutboundMail,
      "delivery-1",
    );
    expect(id).toBe("msg_1");
    expect(seen).toHaveLength(1);
    expect(seen[0]?.url).toBe(`${BASE}/api/app-services/email/send`);
    expect(seen[0]?.headers.get("idempotency-key")).toBe("delivery-1");
    expect(seen[0]?.headers.get("authorization")).toBeNull();
    expect(seen[0]?.body).toEqual({
      to: "ada@acme.example",
      kind: "receipt",
      subject: "Your receipt",
      text: "Thanks",
      html: "<p>Thanks</p>",
      replyTo: "help@acme.example",
    });
  });

  it("ignores a trailing slash on the base address and leaves out an empty HTML body", async () => {
    const seen = stubFetch(() => json(200, { messageId: "msg_2", status: "queued" }));
    await transportOf({ appServicesUrl: `${BASE}/` }).send({ ...MAIL, html: "" }, "delivery-2");
    expect(seen[0]?.url).toBe(`${BASE}/api/app-services/email/send`);
    expect(seen[0]?.body).not.toHaveProperty("html");
    expect(seen[0]?.body["kind"]).toBe("notification");
  });

  it("drops the unsubscribe headers the platform sets itself", async () => {
    const seen = stubFetch(() => json(200, { messageId: "msg_3", status: "queued" }));
    const mail = {
      ...MAIL,
      headers: {
        "List-Unsubscribe": "<https://acme.example/u>",
        "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
      },
    } as OutboundMail;
    await expect(transportOf().send(mail, "delivery-3")).resolves.toBe("msg_3");
    expect(seen[0]?.body).not.toHaveProperty("headers");
  });

  it("refuses copies, attachments and other headers before any call", async () => {
    const seen = stubFetch(() => json(200, { messageId: "msg_x", status: "queued" }));
    const mail = {
      ...MAIL,
      cc: ["b@acme.example"],
      headers: { "X-Campaign": "spring" },
      attachments: [{ filename: "a.pdf", contentType: "application/pdf", content: "AA==" }],
    } as unknown as OutboundMail;
    const error = await refusalOf(transportOf().send(mail, "delivery-4"));
    expect(error).toBeInstanceOf(MailFeatureUnsupportedError);
    expect((error as MailFeatureUnsupportedError).features).toEqual([
      "attachments",
      "cc",
      "headers",
    ]);
    expect(seen).toHaveLength(0);
  });

  it("refuses an address the platform's stop list holds", async () => {
    stubFetch(() => json(200, { messageId: "msg_5", status: "suppressed" }));
    const error = await refusalOf(transportOf().send(MAIL, "delivery-5"));
    expect(error).toBeInstanceOf(RecipientSuppressedError);
    expect((error as RecipientSuppressedError).channel).toBe("mail");
  });

  it("is unavailable on 408, 429 and 5xx, with the Retry-After wait", async () => {
    for (const status of [408, 429, 500, 503]) {
      stubFetch(() => json(status, { error: { code: "app_email_off" } }, { "retry-after": "7" }));
      const error = await refusalOf(transportOf().send(MAIL, `delivery-${status}`));
      expect(error).toBeInstanceOf(ProviderUnavailableError);
      expect((error as ProviderUnavailableError).status).toBe(status);
      expect((error as ProviderUnavailableError).retryAfterMs).toBe(7000);
      expect((error as ProviderUnavailableError).provider).toBe("app_services");
    }
  });

  it("is unavailable when the platform does not answer", async () => {
    vi.stubGlobal("fetch", async () => {
      throw new TypeError("fetch failed");
    });
    const error = await refusalOf(transportOf().send(MAIL, "delivery-6"));
    expect(error).toBeInstanceOf(ProviderUnavailableError);
    expect((error as ProviderUnavailableError).status).toBeUndefined();
  });

  it("is refused on another 4xx with the platform's code and no body", async () => {
    stubFetch(() =>
      json(400, { error: { code: "validation_failed", message: "subject is too long" } }),
    );
    const error = await refusalOf(transportOf().send(MAIL, "delivery-7"));
    expect(ProviderRefusedError.is(error, { status: 400, code: "validation_failed" })).toBe(true);
    expect(JSON.stringify(error)).not.toContain("subject is too long");
  });

  it("refuses an answer it cannot read", async () => {
    stubFetch(() => json(200, { ok: true }));
    const error = await refusalOf(transportOf().send(MAIL, "delivery-8"));
    expect(ProviderRefusedError.is(error, { code: "unreadable_answer" })).toBe(true);
  });

  it("fails closed without a call when no base address is configured", async () => {
    const seen = stubFetch(() => json(200, { messageId: "msg_9", status: "queued" }));
    const transport = new AppServicesMailTransportDriver(buildConfig(NotificationsConfig));
    await expect(transport.send(MAIL, "delivery-9")).rejects.toThrow(/appServicesUrl is not set/);
    expect(seen).toHaveLength(0);
  });
  it("is unavailable with reason timeout when the platform never answers, at exactly appServicesTimeoutMs", async () => {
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
    const pending = refusalOf(transportOf({ appServicesTimeoutMs: 5000 }).send(MAIL, "delivery-t"));
    await vi.advanceTimersByTimeAsync(5000);
    const error = await pending;
    expect(error).toBeInstanceOf(ProviderUnavailableError);
    expect((error as ProviderUnavailableError).reason).toBe("timeout");
  });
});

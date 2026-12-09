/**
 * Stackra file contract:
 * Purpose: `AppServicesMailTransportDriver`, the `app_services` `MailTransport`: sends one rendered mail through the
 *          hosting platform's app-services mail route (`POST <appServicesUrl>/api/app-services/email/send`), so an app
 *          hosted on a platform (a member app on Workers for Platforms) sends mail with no provider key and no vendor
 *          SDK of its own. The platform chooses the provider (Resend today, another provider later) behind the same
 *          route, so the app does not change when the provider does.
 * Boundary: `outboundFetch` (bounded by `appServicesTimeoutMs`, ADR 0260 amendment 2026-12-09, STA-3923; one attempt,
 *           since the delivery job owns the retries) and JSON only: no Node built-in, no SDK, so it runs on workerd. It
 *           holds no credential: the platform adds the app's identity to the call outside the app (its outbound
 *           Worker or egress proxy). Every setting is config (`NotificationsConfig`: the base address, the mail kind,
 *           the time limit); code names no host. The idempotency key goes out as `Idempotency-Key`: the platform keeps
 *           the first answer per key (for a day or more), so a retried delivery job never sends twice and
 *           this driver needs no send log of its own. The platform sends from its own shared domain and adds the
 *           RFC 8058 unsubscribe headers, so `from` is not sent and the `List-Unsubscribe` headers are dropped; a
 *           copy (`cc`, `bcc`), an attachment or any other header is refused with `MailFeatureUnsupportedError`
 *           before the call, since the route carries none of them. A recipient the platform's stop list holds is
 *           refused with `RecipientSuppressedError`. An outage, a time-out, 408, 429 and 5xx are
 *           `ProviderUnavailableError` (retryable, with the `Retry-After` wait when given); any other refusal is
 *           `ProviderRefusedError` with the platform's error code only, never its body. Nothing is logged.
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decisions 15, 16 and 17); ADR 0305 (rule 8: `Driver(MailTransport)`); ADR 0266
 *                     (config picks the driver); ADR 0542 (the Workers target); STA-3635 (P5, S13: app-services
 *                     drivers selected by config, so app code has no keys); ADR 0260 (amendment 2026-12-09,
 *                     STA-3923: the call is bounded by `outboundFetch`).
 */
import { Driver } from "@stackra/container";
import { Duration } from "@stackra/contracts";
import { isRefusal } from "@stackra/errors";
import { ProviderRefusedError, ProviderUnavailableError } from "@stackra/integrations";
import { outboundFetch, RequestTimedOutError } from "@stackra/transport";

import type { NotificationsConfig } from "#config/notifications.config";
import { MailTransport } from "#contracts/ports/mail-transport.port";
import type { MailFeature } from "#contracts/types/mail-feature.type";
import type { OutboundMail } from "#contracts/types/outbound-mail.type";
import { APP_SERVICES_MAIL_PATH } from "#core/constants/app-services-mail-path.constant";
import { MailFeatureUnsupportedError } from "#core/errors/mail-feature-unsupported.error";
import { RecipientSuppressedError } from "#core/errors/recipient-suppressed.error";
import { assertMailHeaders } from "#core/functions/assert-mail-headers.function";
import { mailFeatures } from "#core/functions/mail-features.function";

/** The provider code this driver reports in its refusals. */
const PROVIDER = "app_services";

/** The headers the platform sets itself (RFC 8058 one-click unsubscribe), dropped rather than refused. */
const PLATFORM_HEADERS = new Set(["list-unsubscribe", "list-unsubscribe-post"]);

/** The optional mail parts the route carries. */
const SUPPORTED: ReadonlySet<MailFeature> = new Set<MailFeature>(["replyTo"]);

/** The platform's answer to a send: its message id, and whether it was queued or held by the stop list. */
interface SendAnswer {
  readonly messageId: string;
  readonly status: string;
}

/** Whether `value` is a send answer with a non-empty message id and a status. */
const isSendAnswer = (value: unknown): value is SendAnswer =>
  typeof value === "object" &&
  value !== null &&
  typeof (value as { messageId?: unknown }).messageId === "string" &&
  (value as { messageId: string }).messageId.length > 0 &&
  typeof (value as { status?: unknown }).status === "string";

/** The platform's error code in an error answer (`{ error: { code } }`), when it names one. */
const errorCodeOf = (value: unknown): string | undefined => {
  const code = (value as { error?: { code?: unknown } } | null | undefined)?.error?.code;
  return typeof code === "string" && code.length > 0 ? code : undefined;
};

/** The `Retry-After` wait of `response` in milliseconds, when it gives one in seconds. */
const retryAfterMsOf = (response: Response): number | undefined => {
  const seconds = Number(response.headers.get("retry-after"));
  return Number.isFinite(seconds) && seconds > 0 ? seconds * 1000 : undefined;
};

/**
 * Mail through the hosting platform's app-services route.
 *
 * @example
 * // runway config of a member app hosted on the platform
 * // config.notifications: { appServicesUrl: "https://apps.example.com" }
 * const id = await transport.send(mail, delivery.commandKey);
 */
export class AppServicesMailTransportDriver extends Driver(MailTransport) {
  /** The base address, the mail kind and the time limit. */
  private readonly config: NotificationsConfig;

  /**
   * @param config - the notifications configuration; its `appServices*` fields say where and how to send.
   */
  constructor(config: NotificationsConfig) {
    super();
    this.config = config;
  }

  /**
   * Sends `mail` through the platform once per `idempotencyKey`; the platform answers a repeated key with the first
   * send's id.
   *
   * @returns the platform's id of the sent mail.
   * @throws Error when `appServicesUrl` is not configured (the driver fails closed).
   * @throws TypeError when a header name or value could inject another header.
   * @throws MailFeatureUnsupportedError when the mail uses a part the route does not carry.
   * @throws RecipientSuppressedError when the platform's stop list holds `mail.to`.
   * @throws ProviderUnavailableError when the platform does not answer in time, or answers 408, 429 or 5xx.
   * @throws ProviderRefusedError when the platform refuses the mail (any other 4xx, or an answer it cannot be read).
   */
  async send(mail: OutboundMail, idempotencyKey: string): Promise<string> {
    const base = this.config.appServicesUrl.replace(/\/+$/, "");
    if (base === "")
      throw new Error(
        "NotificationsConfig.appServicesUrl is not set, so the app-services mail driver has no platform to send to",
      );
    assertMailHeaders(mail);
    const headers = Object.keys(mail.headers ?? {}).filter(
      (name) => !PLATFORM_HEADERS.has(name.toLowerCase()),
    );
    const missing = mailFeatures(mail).filter(
      (part) => !SUPPORTED.has(part) && (part !== "headers" || headers.length > 0),
    );
    if (missing.length > 0)
      throw MailFeatureUnsupportedError.create({ provider: PROVIDER, features: missing });

    let response: Response;
    try {
      response = await outboundFetch(`${base}${APP_SERVICES_MAIL_PATH}`, {
        name: "notifications.app_services_mail",
        // The package's own limit, in ms (`appServicesTimeoutMs`), as the `Duration` outboundFetch takes.
        timeout: Duration.parse(`${this.config.appServicesTimeoutMs}ms`),
        // One attempt: the delivery job retries a `ProviderUnavailableError` (with the Retry-After wait) itself.
        attempts: 1,
        method: "POST",
        headers: {
          accept: "application/json",
          "content-type": "application/json",
          "idempotency-key": idempotencyKey,
        },
        body: JSON.stringify({
          to: mail.to,
          kind: this.config.appServicesMailKind,
          subject: mail.subject,
          text: mail.text,
          // An empty body is left out: the route takes HTML as optional and sends the plain text beside it.
          ...(mail.html === "" ? {} : { html: mail.html }),
          ...(mail.replyTo === undefined ? {} : { replyTo: mail.replyTo }),
        }),
      });
    } catch (error) {
      // A time-out and a lost connection are both an outage: the same send may succeed later.
      const timedOut = isRefusal(error, RequestTimedOutError);
      throw ProviderUnavailableError.create(
        { provider: PROVIDER, ...(timedOut ? { reason: "timeout" as const } : {}) },
        { cause: error },
      );
    }

    const payload: unknown = await response.json().catch(() => undefined);
    if (!response.ok) {
      const status = response.status;
      if (status === 408 || status === 429 || status >= 500) {
        const retryAfterMs = retryAfterMsOf(response);
        throw ProviderUnavailableError.create({
          provider: PROVIDER,
          status,
          ...(retryAfterMs === undefined ? {} : { retryAfterMs }),
        });
      }
      const code = errorCodeOf(payload);
      throw ProviderRefusedError.create({
        provider: PROVIDER,
        status,
        ...(code === undefined ? {} : { code }),
      });
    }
    if (!isSendAnswer(payload))
      throw ProviderRefusedError.create({
        provider: PROVIDER,
        status: response.status,
        code: "unreadable_answer",
      });
    // The platform's stop list held the address: nothing was sent, and a retry with this key answers the same.
    if (payload.status === "suppressed")
      throw RecipientSuppressedError.create({ channel: "mail", reason: "stop_list" });
    return payload.messageId;
  }
}

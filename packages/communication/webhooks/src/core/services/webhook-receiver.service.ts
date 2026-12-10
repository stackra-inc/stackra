/**
 * Stackra file contract:
 * Purpose: `WebhookReceiver`, the inbound side of webhooks: it verifies one provider webhook against the secret its URL
 *          resolves, before any field is parsed, routes it by the payload's event type to its `WebhookEvent<I>` class
 *          and writes the event to the outbox, so its listeners run after the delivery is acknowledged.
 * Boundary: a platform service; the generated route (`/webhooks/<module>/<name>/:connectionId`) calls `receive` and maps
 *           a refusal to its status. A connection's URL verifies only against that connection's secret field and the
 *           platform's URL only against the Integration's `@Secret` field, read blind from the `SecretStore`: neither
 *           falls back to the other, so an event signed for one is refused at the other. The event id is the
 *           `webhook-id`, so a redelivery is deduplicated by the inbox; `connection` travels in the event's metadata
 *           and reaches listeners as `ctx.connection`. An event type with no class is acknowledged and dropped, so the
 *           provider never retries it. The scheme is the Integration's: Standard Webhooks, or `hmac` with the recipe in
 *           its `webhooks.signature` (then the event id is the recipe's id header or the payload's `eventId` path, and
 *           the event occurred when it was received), or a regional gateway scheme with its data in `webhooks.recipe`
 *           (`authenticBody` picks the verifier; an `aes_gcm_body` request is parsed from its plaintext; the event id
 *           is the payload's `eventId` path and the event occurred when it was received). An `eventId` of several
 *           parts (payload paths and headers) is joined with `:`; an event whose id header and id parts are missing
 *           (or whose Integration names neither) is refused before its class is built or anything is written. The verified body is parsed as JSON, or as an
 *           `application/x-www-form-urlencoded` body when the recipe's `bodyFormat` is `form`. The written event carries
 *           the inbound call's trace context (`currentMessageTrace`: its correlation id and, inside a span, its
 *           `traceparent` and `tracestate`), so its listeners run under the webhook request's id and trace (ADR 0147
 *           amendment of 2026-12-09 (b)).
 * Runtime: isomorphic
 * Governing contract: ADR 0308 (rules 15, 16 and 20); ADR 0224 (decision 4, as amended); ADR 0078 (decision 4: inbox
 *                     dedup); ADR 0173 (secrets read blind); STA-1357 (the regional gateway schemes); STA-2647 (a
 *                     composite event id).
 */
import { Secret } from "@stackra/config";
import type { SecretStore } from "@stackra/config/contracts";
import { Service } from "@stackra/container";
import { currentMessageTrace } from "@stackra/contracts";
import type { Clock } from "@stackra/contracts";
import { NotFoundError } from "@stackra/errors";
import type { Event } from "@stackra/events";
import type { EventOutbox } from "@stackra/events/contracts";
import {
  InvalidSignatureError,
  resolvePlaceholders,
  WebhookEventIdMissingError,
  type ConnectionStore,
} from "@stackra/integrations";

import { WEBHOOK_EVENTS } from "#core/constants/webhook-events.constant";
import { SignatureScheme } from "#core/enums/signature-scheme.enum";
import { authenticBody } from "#core/functions/authentic-body.function";
import { valueAt } from "#core/functions/value-at.function";
import type { InboundWebhook } from "#core/types/inbound-webhook.type";

/** A string worth verifying with: not empty. */
const textOf = (value: unknown): string | undefined =>
  typeof value === "string" && value !== "" ? value : undefined;

/**
 * Verifies, routes and records inbound webhooks.
 *
 * @example
 * const event = await receiver.receive({ integration: ResendIntegration, connectionId, headers, body });
 */
export class WebhookReceiver extends Service {
  /** Loads a connection's secret field. */
  private readonly connections: ConnectionStore;

  /** Resolves the Integration's `@Secret` fields by name. */
  private readonly secrets: SecretStore;

  /** Where the verified event is written for its listeners. */
  private readonly outbox: EventOutbox;

  /** The tolerance window's now. */
  private readonly clock: Clock;

  /**
   * @param connections - the connection store.
   * @param secrets - the secret store.
   * @param outbox - the event outbox.
   * @param clock - the clock.
   */
  constructor(
    connections: ConnectionStore,
    secrets: SecretStore,
    outbox: EventOutbox,
    clock: Clock,
  ) {
    super();
    this.connections = connections;
    this.secrets = secrets;
    this.outbox = outbox;
    this.clock = clock;
  }

  /**
   * Verifies `request`, then writes the event its type names to the outbox.
   *
   * @returns the event written, or `undefined` when no class handles the payload's type.
   * @throws InvalidSignatureError when the signature, the id or the timestamp does not verify.
   * @throws WebhookEventIdMissingError when a part of the event id the Integration names is missing.
   * @throws NotFoundError when the URL names a connection that does not exist, or the Integration has none.
   * @throws TypeError when the Integration has no registered webhook event or its secret placeholder has no value.
   */
  async receive(request: InboundWebhook): Promise<Event | undefined> {
    const { integration, connectionId, headers } = request;
    const route = WEBHOOK_EVENTS.byIntegration.get(integration);
    if (route === undefined)
      throw new TypeError(
        `${integration.name} has no registered webhook event: gen's entry calls registerWebhookEvents`,
      );
    let lookup: (field: string) => string | undefined;
    if (connectionId === undefined) {
      const names = Secret.members(integration);
      lookup = (field) => {
        const name = names.get(field);
        return name === undefined ? undefined : textOf(this.secrets.get(name));
      };
    } else {
      if (route.connection === undefined) throw NotFoundError.create();
      const connection = await this.connections.byId(route.connection, connectionId);
      lookup = (field) => textOf(Reflect.get(connection, field));
    }
    const { webhooks } = route;
    const secret = resolvePlaceholders(webhooks.secret, lookup);
    const now = this.clock.now();
    const text = await authenticBody(request, webhooks, [secret], now);
    if (text === undefined) throw InvalidSignatureError.create();
    // a form body is parsed as its verifier read it: keys to percent-decoded string values
    const payload: unknown =
      webhooks.recipe?.bodyFormat === "form"
        ? Object.fromEntries(new URLSearchParams(text))
        : JSON.parse(text);
    const type = valueAt(payload, webhooks.eventType.path);
    const eventClass = typeof type === "string" ? route.types.get(type) : undefined;
    if (eventClass === undefined) return undefined;
    let id: string;
    let occurredAt: Date;
    if (webhooks.scheme === SignatureScheme.StandardWebhooks) {
      id = headers["webhook-id"] ?? headers["svix-id"] ?? "";
      occurredAt = new Date(
        Number(headers["webhook-timestamp"] ?? headers["svix-timestamp"]) * 1000,
      );
    } else {
      const idHeader = webhooks.signature?.idHeader;
      const named = idHeader === undefined ? "" : (headers[idHeader] ?? "");
      // a gateway may number its events (Paymob's `obj.id`); one that numbers nothing names the parts of an id
      const parts =
        webhooks.eventId === undefined
          ? []
          : "path" in webhooks.eventId
            ? [{ path: webhooks.eventId.path }]
            : webhooks.eventId.parts;
      const values = parts.map((part) => {
        const value =
          part.path === undefined ? headers[part.header ?? ""] : valueAt(payload, part.path);
        return typeof value === "string" || typeof value === "number" ? String(value) : "";
      });
      // why: an empty id would dedupe every such event as one, so an event without its id header or a named part
      // of its id (or an Integration that names neither) is refused
      if (named === "" && (values.length === 0 || values.some((value) => value === "")))
        throw WebhookEventIdMissingError.create();
      id = named === "" ? values.join(":") : named;
      occurredAt = now;
    }
    // reason: the event's generated schema checks the payload at runtime; `create` types its fields from the class
    const event = (eventClass as unknown as { create: (values: unknown) => Event }).create(payload);
    // the inbound call's trace context rides on the event (ADR 0147 amendment of 2026-12-09 (b)): its consumers run
    // under the webhook request's correlation id and continue its trace, though the write runs outside the pipeline
    const { traceparent, tracestate, correlationId } = currentMessageTrace();
    await this.outbox.write([
      {
        event,
        meta: {
          id,
          occurredAt,
          ...(connectionId === undefined ? {} : { connection: connectionId }),
          ...(correlationId === undefined ? {} : { correlationId }),
          ...(traceparent === undefined ? {} : { traceparent }),
          ...(tracestate === undefined ? {} : { tracestate }),
        },
      },
    ]);
    return event;
  }
}

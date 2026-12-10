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
 *           `application/x-www-form-urlencoded` body when the recipe's `bodyFormat` is `form`; a verified body that
 *           does not parse is refused as `WebhookPayloadInvalidError` (400, never retried), never a 500 the provider
 *           retries forever. A failed signature, an unreadable body and an unrouted event type are counted
 *           (`WEBHOOK_METRICS`, labelled by provider only) and logged without the body when the host binds `Metrics`
 *           and `Logger`. `assertRouted` refuses, at boot, a route Integration with no registered webhook event; the
 *           request path answers such an Integration 404 rather than throwing a `TypeError`.
 * Runtime: isomorphic
 * Governing contract: ADR 0308 (rules 15, 16 and 20); ADR 0224 (decision 4, as amended); ADR 0078 (decision 4: inbox
 *                     dedup); ADR 0173 (secrets read blind); STA-1357 (the regional gateway schemes); STA-2647 (a
 *                     composite event id); STA-3960 (a malformed body is a 400, refusals are counted, the route
 *                     check runs at boot).
 */
import { Secret } from "@stackra/config";
import type { SecretStore } from "@stackra/config/contracts";
import { kindOf, Service } from "@stackra/container";
import type { AnyClass, Container } from "@stackra/container";
import { Logger, Metrics } from "@stackra/contracts";
import type { Clock } from "@stackra/contracts";
import { NotFoundError } from "@stackra/errors";
import type { Event } from "@stackra/events";
import type { EventOutbox } from "@stackra/events/contracts";
import {
  InvalidSignatureError,
  resolvePlaceholders,
  WebhookEventIdMissingError,
  type ConnectionStore,
  type IntegrationClass,
} from "@stackra/integrations";

import { WEBHOOK_EVENTS } from "#core/constants/webhook-events.constant";
import { WEBHOOK_LOG_EVENTS } from "#core/constants/webhook-log-events.constant";
import { WEBHOOK_METRICS } from "#core/constants/webhook-metrics.constant";
import { SignatureScheme } from "#core/enums/signature-scheme.enum";
import { WebhookPayloadInvalidError } from "#core/errors/webhook-payload-invalid.error";
import { authenticBody } from "#core/functions/authentic-body.function";
import { valueAt } from "#core/functions/value-at.function";
import type { InboundWebhook } from "#core/types/inbound-webhook.type";

/** A string worth verifying with: not empty. */
const textOf = (value: unknown): string | undefined =>
  typeof value === "string" && value !== "" ? value : undefined;

/** The longest event type a log line carries; a provider's codes are far shorter, a hostile payload need not be. */
const EVENT_TYPE_MAX = 128;

/** The Integration's provider code (`stripe`), the one label the receiver's counters carry. */
const providerOf = (integration: IntegrationClass): string => {
  const provider = kindOf(integration)?.options["provider"];
  return typeof provider === "string" ? provider : integration.name;
};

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
   * The container the host's `Logger` and `Metrics` are read from, each only when bound. They are not constructor
   * ports: gen wires every constructor parameter as a required token, so an optional port there would fail to
   * resolve in an app that binds no metrics (STA-4029).
   */
  private readonly container: Container | undefined;

  /**
   * @param connections - the connection store.
   * @param secrets - the secret store.
   * @param outbox - the event outbox.
   * @param clock - the clock.
   * @param container - the container the host's `Logger` (refused and dropped deliveries, never their body) and
   *                    `Metrics` (the refusal and drop counters) are read from, each only when bound; optional.
   */
  constructor(
    connections: ConnectionStore,
    secrets: SecretStore,
    outbox: EventOutbox,
    clock: Clock,
    container?: Container,
  ) {
    super();
    this.connections = connections;
    this.secrets = secrets;
    this.outbox = outbox;
    this.clock = clock;
    this.container = container;
  }

  /** The host's logger, or `undefined` when it binds none. */
  private get logger(): Logger | undefined {
    return this.bound(Logger);
  }

  /** The host's metrics, or `undefined` when it binds none. */
  private get metrics(): Metrics | undefined {
    return this.bound(Metrics);
  }

  /**
   * Refuses, at boot, every Integration a webhook route names that no `registerWebhookEvents` row routes, so a
   * wiring mistake stops the service from starting instead of failing each delivery. The generated route calls it
   * from its constructor, after `#stackra/registrations` has run.
   *
   * @param integrations - the Integrations the route receives webhooks for.
   * @throws TypeError naming every Integration with no registered webhook event.
   * @example
   * receiver.assertRouted([StripeIntegration, ResendIntegration]);
   */
  assertRouted(integrations: Iterable<IntegrationClass>): void {
    const missing = [...integrations]
      .filter((integration) => !WEBHOOK_EVENTS.byIntegration.has(integration))
      .map((integration) => integration.name);
    if (missing.length > 0)
      throw new TypeError(
        `${missing.join(", ")} ${missing.length === 1 ? "has" : "have"} no registered webhook event: gen's entry calls registerWebhookEvents`,
      );
  }

  /**
   * Verifies `request`, then writes the event its type names to the outbox.
   *
   * @returns the event written, or `undefined` when no class handles the payload's type.
   * @throws InvalidSignatureError when the signature, the id or the timestamp does not verify.
   * @throws WebhookPayloadInvalidError when the verified body does not parse.
   * @throws WebhookEventIdMissingError when a part of the event id the Integration names is missing.
   * @throws NotFoundError when the URL names a connection that does not exist, the Integration has none, or the
   *         Integration has no registered webhook event (a wiring mistake `assertRouted` refuses at boot).
   * @throws TypeError when the Integration's secret placeholder has no value.
   */
  async receive(request: InboundWebhook): Promise<Event | undefined> {
    const { integration, connectionId, headers } = request;
    const provider = providerOf(integration);
    const route = WEBHOOK_EVENTS.byIntegration.get(integration);
    if (route === undefined) {
      // why: the boot check refuses this; should a route skip it, a 404 is answered rather than a 500 retried forever
      this.metrics?.counter(WEBHOOK_METRICS.routeMissing, 1, { provider });
      this.logger?.error(WEBHOOK_LOG_EVENTS.routeMissing, {
        provider,
        integration: integration.name,
      });
      throw NotFoundError.create();
    }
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
    if (text === undefined) {
      this.metrics?.counter(WEBHOOK_METRICS.signatureFailed, 1, { provider });
      this.logger?.info(WEBHOOK_LOG_EVENTS.signatureFailed, {
        provider,
        ...(connectionId === undefined ? {} : { connectionId }),
      });
      throw InvalidSignatureError.create();
    }
    let payload: unknown;
    try {
      // a form body is parsed as its verifier read it: keys to percent-decoded string values
      payload =
        webhooks.recipe?.bodyFormat === "form"
          ? Object.fromEntries(new URLSearchParams(text))
          : JSON.parse(text);
    } catch (error) {
      // why: a raw SyntaxError answers 500 and the provider retries a body that can never parse; the parse error
      // stays the refusal's cause, and nothing of the body reaches the log line or the refusal's message
      this.metrics?.counter(WEBHOOK_METRICS.payloadInvalid, 1, { provider });
      this.logger?.warn(WEBHOOK_LOG_EVENTS.payloadInvalid, {
        provider,
        ...(connectionId === undefined ? {} : { connectionId }),
      });
      throw WebhookPayloadInvalidError.create({}, { cause: error });
    }
    const type = valueAt(payload, webhooks.eventType.path);
    const eventClass = typeof type === "string" ? route.types.get(type) : undefined;
    if (eventClass === undefined) {
      // the event type is a log field, never a label: a hostile payload could name any number of them
      this.metrics?.counter(WEBHOOK_METRICS.eventUnrouted, 1, { provider });
      this.logger?.info(WEBHOOK_LOG_EVENTS.eventUnrouted, {
        provider,
        eventType: typeof type === "string" ? type.slice(0, EVENT_TYPE_MAX) : null,
        ...(connectionId === undefined ? {} : { connectionId }),
      });
      return undefined;
    }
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
    await this.outbox.write([
      {
        event,
        meta: {
          id,
          occurredAt,
          ...(connectionId === undefined ? {} : { connection: connectionId }),
        },
      },
    ]);
    return event;
  }

  /** The bound instance of `port` in the injected container, or `undefined` when there is none. */
  private bound<T extends object>(port: AnyClass<T>): T | undefined {
    const container = this.container;
    if (container === undefined) return undefined;
    try {
      return container.has(port) ? container.get(port) : undefined;
    } catch {
      // A port the container lists but cannot build (no driver) is the same as an unbound one here.
      return undefined;
    }
  }
}

/**
 * Stackra file contract:
 * Purpose: `InboxService`, the consumer side of an integration event: it rebuilds the event from its envelope, claims
 *          the event id and, only on the first claim, hands the event to the in-process bus and drains it, all in one
 *          transaction in the event's scope, so a redelivered event runs its listeners once. In a process that hosts the
 *          producer and a consumer, the consumer's mirror class (`EVENT_NAMES.mirrors`) is rebuilt and delivered as
 *          well, so the consumer's listeners hear it (STA-3273).
 * Boundary: a platform service over the `InboxDriver` port, @stackra/events' `EventBus`, the `Database` and the
 *           `Clock`. Another version of a known event is read through @stackra/versioning (stackra-403): an older one is
 *           lifted by its `Change.up` (`upgrade`) to the class this process has; a newer one is left unclaimed, since
 *           its producer publishes the older version beside it under the same id until the change's sunset. The generated subscription of a consuming service calls `receive`, and so does the in-process
 *           publisher. An unknown wire name is refused before the claim, so the event stays unreceived for a later
 *           release. A failing listener is recorded on its delivery (the bus's rule) and the event still counts as
 *           received; a claim whose transaction rolls back is released. Every receipt runs inside `withScope`, the
 *           event's scope or none, so a scope never leaks into the next receipt of the same transaction; with a
 *           `CallIsolation` bound when `connect` ran (ADR 0495) it runs there instead, as the envelope's actor (none:
 *           a platform call, which matches no tenant row) in the event's scope. `drain` runs
 *           everything the bus has queued, as @stackra/events' bus does. Relays (listeners taking an `EventEnvelope`,
 *           resolved by `connect`, dropped by `disconnect` on shutdown) get every claimed envelope, a wire name with no class included, so a service with
 *           a relay claims an unknown event for its relay instead of refusing it. A relay that throws rolls the receipt
 *           back (the claim is released and the event is redelivered), so a relay should be a queued listener.
 *           `receive`'s `producer` is the service the caller's transport verified (the topic's owner, the cross-app
 *           sender, this service's own relay in process); relays and listeners see it as `ctx.producer`, and nothing
 *           else sets it: the envelope's own `producer` and any `producer` in its metadata are ignored (STA-1792).
 *           A generated topic subscription calls `receiveFromTopic` with the topic's owning service: the owner is the
 *           verified producer only when the publishing relay's stamp names it too, since another service's relay can
 *           reach the owner's topic (its event class is importable from `#stackra/clients`, and importing the
 *           owner's topics registers their publishers) and stamps its own service; on a mismatch the event is
 *           delivered with no producer.
 * Runtime: node
 * Governing contract: ADR 0078 (decisions 2 to 4: the inbox deduplicates on the event id); ADR 0141 (decisions 2 and 3);
 *                     ADR 0260 (decision 4: the relay); ADR 0509 (decision 7) and ADR 0511 (decision 11: the
 *                     verified producer);
 *                     ADR 0327 (decision 9: the scope session); ADR 0495 (decision 2 and its amendment of 2026-12-09:
 *                     no platform-actor fallback).
 */
import { CallIsolation, ScopeOwnership } from "@stackra/actions/contracts";
import { Service } from "@stackra/container";
import type { AnyClass } from "@stackra/container";
import { ActorKind, Logger, Metrics } from "@stackra/contracts";
import type { Actor, Clock } from "@stackra/contracts";
import type { Database } from "@stackra/database";
import { EVENT_NAMES } from "@stackra/events";
import type { Event, EventBus, Listener, ListenerContext } from "@stackra/events";
import { upgrade } from "@stackra/versioning";

import type { EventEnvelope, InboxDriver } from "#contracts/index";
import { OUTBOX_LOG_EVENTS } from "#core/constants/outbox-log-events.constant";
import { OUTBOX_METRICS } from "#core/constants/outbox-metrics.constant";
import { RELAYS } from "#core/constants/relays.constant";
import { ActorMismatchError } from "#core/errors/actor-mismatch.error";
import { UnknownEventError } from "#core/errors/unknown-event.error";
import { wireVersionOf } from "#core/functions/wire-version-of.function";

/**
 * The principal of an envelope that carries no actor: it holds no grant and claims no tenant, so the policy denies it
 * everything and it matches no tenant row. Never the platform actor (`ActorKind.System`), which `CallIsolation` gives
 * the claimed scope's tenant and the policy gives every permission (STA-3981).
 */
const NO_ACTOR: Actor = Object.freeze({ kind: ActorKind.Anonymous, id: "anon_inbox" });

/**
 * Receives integration events once each.
 *
 * @example
 * // in a consuming service's generated subscription handler
 * await inbox.receive(envelope);
 */
export class InboxService extends Service {
  /** Where received ids are kept. */
  private readonly driver: InboxDriver;

  /** The bus the listeners are subscribed on. */
  private readonly bus: EventBus;

  /** Opens the transaction and scope of each receipt. */
  private readonly database: Database;

  /** Reads when an id is received. */
  private readonly clock: Clock;

  /** The relays `connect` resolved, in registration order. */
  private readonly relays: Listener[] = [];

  /** The isolation `connect` found bound, if any; each receipt runs in it as the envelope's actor. */
  private isolation: CallIsolation | undefined;

  /** The ownership check `connect` found bound, if any; an actor that fails it is not trusted. */
  private ownership: ScopeOwnership | undefined;

  /** The logger `connect` found bound, if any. */
  private logger: Logger | undefined;

  /** The metrics port `connect` found bound, if any. */
  private metrics: Metrics | undefined;

  /**
   * @param driver - the store of received ids.
   * @param bus - the in-process bus that runs the listeners.
   * @param database - the connected database each receipt runs a transaction of.
   * @param clock - the time an id is received at.
   */
  constructor(driver: InboxDriver, bus: EventBus, database: Database, clock: Clock) {
    super();
    this.driver = driver;
    this.bus = bus;
    this.database = database;
    this.clock = clock;
  }

  /**
   * Resolves every registered relay that `container` binds; connecting again adds none twice.
   *
   * @param container - a container or a testing app; relays of modules it did not boot are skipped.
   */
  connect(container: {
    has: (type: AnyClass) => boolean;
    get: <T extends object>(type: AnyClass<T>) => T;
  }): void {
    this.isolation = container.has(CallIsolation) ? container.get(CallIsolation) : undefined;
    this.ownership = container.has(ScopeOwnership) ? container.get(ScopeOwnership) : undefined;
    this.logger = container.has(Logger) ? container.get(Logger) : undefined;
    this.metrics = container.has(Metrics) ? container.get(Metrics) : undefined;
    for (const type of RELAYS)
      if (container.has(type)) {
        const relay = container.get(type);
        if (!this.relays.includes(relay)) this.relays.push(relay);
      }
  }

  /** Drops the connected relays (the boot calls it on shutdown); a later receipt sees none. */
  disconnect(): void {
    this.relays.splice(0);
    this.isolation = undefined;
    this.ownership = undefined;
    this.logger = undefined;
    this.metrics = undefined;
  }

  /**
   * Runs the listeners of the event in `envelope`, and hands the envelope to each relay, unless its id was received
   * before.
   *
   * @param producer - the service that published it, as the caller's transport verified it; never `envelope.producer`
   *                   read from a body the caller cannot authenticate. None: the listeners see no producer.
   * @returns `true` when this call ran it, `false` when it had been received or carries a newer version than this
   *          process reads (the producer publishes the older one too, under the same id).
   * @throws UnknownEventError when its wire name names no integration event of this process and no relay is connected.
   * @throws ActorMismatchError when a `ScopeOwnership` is bound and says the envelope's actor does not belong to its
   *         scope; nothing ran and the id is not recorded, so the transport dead-letters the delivery.
   * @throws ZodError when its data breaks the schema of the version it carries.
   * @throws RangeError when it carries an older version whose `Change` is not registered (its sunset passed).
   */
  async receive(envelope: EventEnvelope, producer?: string): Promise<boolean> {
    const wire = wireVersionOf(envelope.type);
    // A newer version than this process reads: its producer publishes the older one under the same id, so wait for it.
    if (wire !== undefined && wire.version > wire.current) return false;
    if (wire === undefined && this.relays.length === 0)
      throw UnknownEventError.create({ type: envelope.type });
    let event: Event | undefined;
    if (wire !== undefined)
      event =
        wire.version === wire.current
          ? wire.type.create(envelope.data as never)
          : upgrade(wire.type, envelope.data, wire.version);
    // One process hosting the producer and this consumer: the consumer's listeners are on its generated mirror class,
    // which shares the wire name, so the mirror's event is delivered too (STA-3273). A current version only.
    const mirrored =
      wire !== undefined && wire.version === wire.current
        ? (EVENT_NAMES.mirrors.get(envelope.type) ?? []).map((type) =>
            (type as unknown as { create: (values: never) => Event }).create(
              envelope.data as never,
            ),
          )
        : [];
    const claimed: Record<string, unknown> = { ...envelope.meta };
    // the producer is what the transport verified, never what the body claims (STA-1792)
    delete claimed["producer"];
    const meta = {
      ...(claimed as EventEnvelope["meta"]),
      id: envelope.id,
      occurredAt: new Date(envelope.occurredAt),
    };
    const receive = async () => {
      if (!(await this.driver.claim(envelope.id, this.clock.now()))) return false;
      const { id, ...rest } = meta;
      // a relay forwards the envelope and writes nothing to audit, so its `audit` keeps nothing
      const context: ListenerContext = {
        ...rest,
        eventId: id,
        ...(producer === undefined ? {} : { producer }),
        now: () => this.clock.now(),
        audit: () => undefined,
      };
      for (const relay of this.relays) await relay.handle(envelope as never, context);
      if (event !== undefined) {
        this.bus.deliver(event, meta, producer);
        for (const mirror of mirrored) this.bus.deliver(mirror, meta, producer);
        await this.bus.drain();
      }
      return true;
    };
    return this.isolation === undefined
      ? this.database.withScope(envelope.scope ?? [], receive)
      : this.receiveIsolated(this.isolation, await this.actorOf(envelope), envelope, receive);
  }

  /**
   * Receives an envelope delivered on a topic `owner` declares: `owner` is its verified producer only when the
   * publishing relay's stamp (`envelope.producer`) names the same service; otherwise it runs with no producer, so a
   * listener that acts only for `owner` ignores it.
   *
   * @param owner - the member of the service whose generated events file declares the topic.
   * @returns what `receive` returns.
   * @throws what `receive` throws.
   * @example
   * // a generated subscription handler
   * await inbox.receiveFromTopic(message.body as EventEnvelope, "tasks");
   */
  receiveFromTopic(envelope: EventEnvelope, owner: string): Promise<boolean> {
    return this.receive(envelope, envelope.producer === owner ? owner : undefined);
  }

  /** Forgets the ids received before `before`; the retention purge a scheduled job runs. */
  prune(before: Date): Promise<void> {
    return this.driver.prune(before);
  }

  /** Runs `receive` in the isolation, in a transaction of its own so the in-process relay's tick never carries one actor's tenant into the next receipt. */
  private receiveIsolated(
    isolation: CallIsolation,
    actor: Actor,
    envelope: EventEnvelope,
    receive: () => Promise<boolean>,
  ): Promise<boolean> {
    return this.database.transaction(
      () => isolation.run(actor, envelope.scope, receive, { readOnly: false }),
      { requiresNew: true },
    );
  }

  /**
   * The actor a receipt runs as: the envelope's, trusted (the event bus is trusted for actor identity, ADR 0142) unless a
   * bound `ScopeOwnership` says its scope does not own the envelope's; an envelope with no actor gets the no-grants
   * principal.
   *
   * @throws ActorMismatchError when the stored actor fails the ownership check: logged by event id and type only and
   *         counted, never downgraded to the platform actor (STA-3981).
   */
  private async actorOf(envelope: EventEnvelope): Promise<Actor> {
    const stored = envelope.meta.actor;
    if (stored === undefined) return NO_ACTOR;
    if (this.ownership === undefined || (await this.ownership.holds(stored, envelope.scope)))
      return stored;
    this.logger?.error(OUTBOX_LOG_EVENTS.inboxActorMismatch, {
      eventId: envelope.id,
      type: envelope.type,
    });
    this.metrics?.counter(OUTBOX_METRICS.inboxActorMismatch, 1, { type: envelope.type });
    throw ActorMismatchError.create({ eventId: envelope.id, type: envelope.type });
  }
}

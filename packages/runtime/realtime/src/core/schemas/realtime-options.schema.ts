/**
 * Stackra file contract:
 * Purpose: `RealtimeOptions`, the shape of `RealtimeConfig`. Server fields: which `RealtimeDriver` serves sessions,
 *          which realms may hear tenant channels and how long a subscribe token lasts. Client fields: the realtime
 *          origin, whether the connection is suspended in the background and resumed on foreground, the grace before
 *          it suspends, the longest wait between reconnect attempts, and how long the event-stream fallback waits for the server
 *          to answer (`streamTimeout`, STA-3923). Venue fields: the local-network relay's driver,
 *          port, advertised address, the peers a device probes and how long it waits for one.
 *          `health` tunes `RealtimeHealthIndicatorDriver`, the `/readyz` probe.
 * Boundary: a shape class; it registers this package's own schema (`REALTIME_CONFIG_SCHEMA`) for itself when the
 *           module loads. One configuration serves both sides, so a service and an app override the fields they use.
 *           The origin comes from the host's env configuration (`realtimeOrigin`), so this shape has no env map. The
 *           defaults are dev-safe: the memory driver, every realm, fifteen-minute tokens, a connection that stays
 *           open in the background (a browser tab), backoff capped at thirty seconds, the in-process fan-out and the
 *           room caps of ADR 0346 (the member cap counted across instances). The Valkey URL carries its password, so
 *           it is the `REALTIME_VALKEY_URL` secret; the venue relay's shared key is the `REALTIME_LOCAL_RELAY_KEY`
 *           secret; the `hmac` token seal's key is the `REALTIME_TOKEN_KEY` secret. The Workers target (ADR 0542)
 *           selects `driver: durable_object` with `tokenSeal: hmac`; the defaults keep the engine target as it was.
 * Runtime: isomorphic
 * Governing contract: ADR 0225 (decision 1); ADR 0294 (decisions 4, 19 and 26); ADR 0295 (decision 10); owner D10
 *                     2026-10-28 (stackra-223: `maxBackoff` is a `Duration`, was `maxBackoffSeconds`); ADR 0260
 *                     (amendment 2026-12-09, STA-3923: an outbound timeout is configuration).
 */
import { Secret } from "@stackra/config";
import type { DriverName } from "@stackra/container";
import { Duration, Realm } from "@stackra/contracts";
import { Field, Int, registerSchemas, Schema } from "@stackra/validation";

import type { RealtimeDriver } from "#contracts/ports/realtime-driver.port";
import type { RealtimeFanout } from "#contracts/ports/realtime-fanout.port";
import type { RealtimeLocalRelay } from "#contracts/ports/realtime-local-relay.port";
import type { RealtimeTokenSeal } from "#contracts/ports/realtime-token-seal.port";
import { REALTIME_CONFIG_SCHEMA } from "#core/constants/realtime-config-schema.constant";
import "#core/types/realtime-local-relay-name.type";
import "#core/types/realtime-token-seal-name.type";

/**
 * The realtime settings of a member.
 *
 * @example
 * export class RealtimeConfig extends BaseRealtimeConfig {
 *   override channelRealms: Realm[] = [Realm.Staff];
 *   override subscribeTokenTtl = Duration.minutes(5);
 * }
 */
export class RealtimeOptions extends Schema {
  /** Seconds in the background before the connection is suspended, when `reconnectOnForeground` is on. */
  @Int({ min: 0 })
  backgroundGraceSeconds = 60;

  /** The `valkey` fan-out's server (`redis://` or `rediss://`, with its password); empty until the secret is set. */
  @Secret("REALTIME_VALKEY_URL")
  fanoutValkeyUrl = "";

  /**
   * The key the `hmac` token seal signs subscribe and room tokens with (at least 32 characters); empty until the
   * secret is set, and unused by the default `process` seal.
   */
  @Secret("REALTIME_TOKEN_KEY")
  tokenKey = "";

  /** The key every device of one venue shares to link to its relay; empty until the secret is set. */
  @Secret("REALTIME_LOCAL_RELAY_KEY")
  localRelayKey = "";

  /** The port a hosting device serves the relay on. */
  @Int({
    min: 1,
    max: 65_535,
  })
  localRelayPort = 4790;

  /** How long a probe waits for a relay to answer, in milliseconds. */
  @Int({ min: 100 })
  localRelayProbeMs = 1500;

  /** The caps of collaboration rooms (ADR 0346 decision 6); a member over one is dropped with `room_limit_reached`. */
  // reason: a nested driver option a host override replaces whole; the shipped config schema holds its rules
  @Field(REALTIME_CONFIG_SCHEMA.shape.rooms)
  rooms: {
    /** Members per room: on this instance, or on all of them with `countAcrossInstances`. */
    maxMembers: number;
    /** Count `maxMembers` over every instance (their counts arrive through the fan-out), not this one alone. */
    countAcrossInstances: boolean;
    /** The largest message payload, in bytes. */
    maxMessageBytes: number;
    /** Messages one member may send per second. */
    maxMessagesPerSecond: number;
    /** Seconds a member may stay silent before it is closed. */
    idleCloseSeconds: number;
  } = {
    maxMembers: 50,
    countAcrossInstances: true,
    maxMessageBytes: 65_536,
    maxMessagesPerSecond: 20,
    idleCloseSeconds: 60,
  };

  /** How `RealtimeHealthIndicatorDriver` probes the realtime fan-out for `/readyz`. */
  // reason: a nested option a host override replaces whole; the shipped config schema holds its rules
  @Field(REALTIME_CONFIG_SCHEMA.shape.health)
  health: {
    /** How long the probe may take. */
    timeout: Duration;
    /** Whether a failed probe fails readiness; `false` reports `degraded` instead. */
    critical: boolean;
  } = { timeout: Duration.seconds(2), critical: true };

  /** The `durable_object` driver's rooms on the Workers target (ADR 0542). */
  // reason: a nested driver option a host override replaces whole; the shipped config schema holds its rules
  @Field(REALTIME_CONFIG_SCHEMA.shape.durableObject)
  durableObject: {
    /** The Durable Object binding of `RealtimeRoomObject` in the Worker's wrangler config. */
    binding: string;
    /** The path whose WebSocket upgrades `routeRealtimeUpgrade` forwards to the rooms. */
    path: string;
  } = { binding: "REALTIME_ROOMS", path: "/realtime" };

  /**
   * How long the event-stream fallback of the `websocket` transport waits for the server to answer (its response
   * headers; a stream that has started is never cut). A `Duration` above zero and at most 5 minutes; 10 seconds by
   * default (ADR 0260 amendment 2026-12-09, STA-3923). A timed-out link reports `onClose`, so the connection retries
   * on its own backoff.
   */
  // reason: a duration in either form, stored canonical; the shipped config schema holds its rule
  @Field(REALTIME_CONFIG_SCHEMA.shape.streamTimeout)
  streamTimeout: Duration = Duration.seconds(10);

  /**
   * The `RealtimeDriver` a service serves sessions with: `memory` in dev, `sse` or `websocket` deployed on the engine
   * target, `durable_object` on the Workers target.
   */
  driver: DriverName<RealtimeDriver> = "memory";

  /**
   * Where a subscribe or room token keeps its claims: `process` in the issuing process (one instance, the engine
   * default), `hmac` sealed into the token with `tokenKey`, so any instance or Durable Object can redeem it (the
   * Workers target, beside `driver: durable_object`).
   */
  tokenSeal: DriverName<RealtimeTokenSeal> = "process";

  /** Where clients connect (`https://api.acme.example`); empty means the page origin. */
  origin = "";

  /** The realms whose sessions may hear tenant channels; a principal always hears its own channel. */
  channelRealms: Realm[] = [Realm.Platform, Realm.Staff, Realm.Customer];

  /** The longest wait between reconnect attempts (the `max` of the reconnect `RetryPolicy`); at least one second. */
  maxBackoff: Duration = Duration.seconds(30);

  /** How long a subscribe token, and the connection it opens, lasts; at least ten seconds. */
  subscribeTokenTtl: Duration = Duration.minutes(15);

  /** Suspend the connection after `backgroundGraceSeconds` in the background and reconnect on foreground. */
  reconnectOnForeground = false;

  /** The fan-out between a service's instances: `local` for one instance, `valkey` for Valkey pub/sub. */
  fanout: DriverName<RealtimeFanout> = "local";

  /** The Valkey pub/sub channel the instances of one service share. */
  fanoutChannel = "realtime:fanout";

  /** The venue relay's driver: `lan` serves and probes over the local network (`./node`). */
  localRelay: DriverName<RealtimeLocalRelay> = "lan";

  /** The address a hosting device gives the others (`192.168.1.20`); empty means its first local IPv4 address. */
  localRelayAddress = "";

  /** The relays a device probes, in order (`http://192.168.1.20:4790`): the venue's hosting devices. */
  localRelayPeers: string[] = [];
}

registerSchemas([[RealtimeOptions, REALTIME_CONFIG_SCHEMA]]);

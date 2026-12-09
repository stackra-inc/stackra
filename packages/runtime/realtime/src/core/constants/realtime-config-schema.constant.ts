/**
 * Stackra file contract:
 * Purpose: `REALTIME_CONFIG_SCHEMA`, the zod schema this package ships for `RealtimeConfig` (exported as
 *          `RealtimeConfig$`): the server driver, the realtime origin, the realms allowed on tenant channels, the
 *          subscribe token's lifetime, the client's background and reconnect behaviour, the fan-out between instances,
 *          the room caps, the venue's local-network relay, where subscribe tokens keep their claims (`tokenSeal`, with
 *          the `tokenKey` secret for `hmac`) and the Workers target's Durable Object rooms (`durableObject`).
 *          The `health` field tunes `RealtimeHealthIndicatorDriver` for `/readyz`.
 * Boundary: the stand-in for what gen writes for this package. Every field has a default, so `.parse({})` gives the
 *           full defaults and a host's generated `RealtimeConfig$` extends it (`shape.x.unwrap().default(...)`). The
 *           defaults equal `RealtimeOptions`' initializers (tested). No object-level refinement, so `.extend(...)`
 *           stays possible.
 *           A deployed environment (`environment`, from `STACKRA_ENVIRONMENT` only, STA-2844) refuses `driver` `memory`
 *           through `refuseDevOnly` of @stackra/config, so boot fails with `ConfigInvalidError` naming the field (ADR
 *           0541 amendment of 2026-12-09, STA-3944).
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decision 26: a package ships its own `X$`); ADR 0225 (decision 1); owner D10
 *                     2026-10-28 (stackra-223: `maxBackoff` is a `Duration`, was `maxBackoffSeconds`).
 */
import { refuseDevOnly, RUNNING_ENVIRONMENT_SCHEMA } from "@stackra/config";
import { Duration, Enum, Realm } from "@stackra/contracts";
import { z } from "zod";

import { HEALTH_CHECK_SCHEMA } from "#core/constants/health-check-schema.constant";

/** An origin without a path (`https://api.acme.example`), or empty for the page origin. */
const ORIGIN = /^(https?:\/\/[^/\s]+)?$/;

/** The shortest subscribe token lifetime accepted: ten seconds, enough to connect over a slow network. */
const MIN_TOKEN_TTL_MS = 10_000;

/** The shortest reconnect cap accepted: one second, the first reconnect wait. */
const MIN_MAX_BACKOFF_MS = 1000;

/** Whether `value` is a `Duration` of at least one second. */
const isMaxBackoff = (value: unknown): value is Duration =>
  typeof value === "string" && Duration.toMilliseconds(value as Duration) >= MIN_MAX_BACKOFF_MS;

/** Whether `value` is a `Duration` of at least ten seconds. */
const isTokenTtl = (value: unknown): value is Duration =>
  typeof value === "string" && Duration.toMilliseconds(value as Duration) >= MIN_TOKEN_TTL_MS;

// shortcut: authored until gen compiles this package's RealtimeOptions into #stackra/schemas; replace with STA-339.
/** The shipped `RealtimeConfig$`. */
export const REALTIME_CONFIG_SCHEMA = z
  .object({
    driver: z.enum(["sse", "websocket", "memory", "durable_object"]).default("memory"),
    tokenSeal: z.enum(["process", "hmac"]).default("process"),
    tokenKey: z.string().default(""),
    origin: z.string().regex(ORIGIN).default(""),
    channelRealms: z.array(z.enum(Enum.values(Realm))).default(() => Enum.values(Realm)),
    subscribeTokenTtl: z
      .custom<Duration>(isTokenTtl, { message: "subscribeTokenTtl is a Duration of at least 10s" })
      .default(Duration.minutes(15)),
    reconnectOnForeground: z.boolean().default(false),
    backgroundGraceSeconds: z.number().int().min(0).default(60),
    maxBackoff: z
      .custom<Duration>(isMaxBackoff, { message: "maxBackoff is a Duration of at least 1s" })
      .default(Duration.seconds(30)),
    fanout: z.enum(["local", "memory", "valkey"]).default("local"),
    fanoutValkeyUrl: z.string().default(""),
    fanoutChannel: z.string().min(1).default("realtime:fanout"),
    rooms: z
      .object({
        maxMembers: z.number().int().min(1).default(50),
        countAcrossInstances: z.boolean().default(true),
        maxMessageBytes: z.number().int().min(1).default(65_536),
        maxMessagesPerSecond: z.number().int().min(1).default(20),
        idleCloseSeconds: z.number().int().min(1).default(60),
      })
      .default(() => ({
        maxMembers: 50,
        countAcrossInstances: true,
        maxMessageBytes: 65_536,
        maxMessagesPerSecond: 20,
        idleCloseSeconds: 60,
      })),
    localRelay: z.enum(["lan"]).default("lan"),
    localRelayKey: z.string().default(""),
    localRelayPort: z.number().int().min(1).max(65_535).default(4790),
    localRelayAddress: z.string().default(""),
    localRelayPeers: z.array(z.string().regex(/^https?:\/\/[^/\s]+$/)).default(() => []),
    localRelayProbeMs: z.number().int().min(100).default(1500),
    durableObject: z
      .object({
        binding: z
          .string()
          .regex(/^[A-Z][A-Z0-9_]*$/)
          .default("REALTIME_ROOMS"),
        path: z
          .string()
          .regex(/^\/[a-z0-9/_-]*$/)
          .default("/realtime"),
      })
      .default(() => ({ binding: "REALTIME_ROOMS", path: "/realtime" })),
    health: HEALTH_CHECK_SCHEMA,
    // the one closed list (@stackra/config): a typo fails config, never runs as dev
    environment: RUNNING_ENVIRONMENT_SCHEMA,
  })
  .superRefine(
    refuseDevOnly("realtime", {
      driver: {
        why: "serves sessions inside one process only, so a member connected to another instance never hears the event",
        select: "sse or websocket (engine) or durable_object (Workers)",
      },
    }),
  );

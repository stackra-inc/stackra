/**
 * Stackra file contract:
 * Purpose: unit tests of `routeRealtimeUpgrade`: it answers `undefined` for a request that is not a WebSocket upgrade
 *          or not on the realtime paths (including a plain GET, so server-sent events fall through); it refuses a token
 *          that does not open, is of the other kind or has expired with the engine's 4401 socket, never forwarding it;
 *          a channel token joins its tenant's object (overwriting any client admission header) and is registered with
 *          its principal's object, a platform session joins its principal's object unregistered, and a room token
 *          joins its document room on the room path; a failed registration is logged and the upgrade still answers;
 *          the path comes from `realtime.durableObject.path`; a missing binding is a `TypeError`.
 * Boundary: test only; the container is a stand-in with the config, the `hmac` seal and a recording logger; the
 *           binding lookup and the WebSocket pair are in-memory fakes over real `RealtimeRoomObject`s.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0542 (decision 4); ADR 0225 (decision 1).
 */
import { buildConfig } from "@stackra/config";
import { SecretStore } from "@stackra/config/contracts";
import type { Container } from "@stackra/container";
import { Logger, Realm } from "@stackra/contracts";
import { afterEach, beforeEach, describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { RealtimeConfig } from "#config/realtime.config";
import { RealtimeTokenSeal } from "#contracts/ports/realtime-token-seal.port";
import type { RealtimeTokenClaims } from "#contracts/types/realtime-token-claims.type";
import { FakeRoomNamespace } from "#worker/__tests__/fixtures/fake-room-objects.fixture";
import { socketOf } from "#worker/__tests__/fixtures/fake-socket-pair.fixture";
import { ROOM_OBJECT_PROTOCOL as P } from "#worker/constants/room-object-protocol.constant";
import { HmacRealtimeTokenSealDriver } from "#worker/drivers/hmac-realtime-token-seal.driver";
import { routeRealtimeUpgrade } from "#worker/functions/route-realtime-upgrade.function";

/** The Worker's bindings. */
const worker = vi.hoisted(() => ({ bindings: {} as Record<string, unknown> }));

vi.mock("#worker/functions/worker-binding.function", () => ({
  workerBinding: (name: string) => worker.bindings[name],
}));

vi.mock("#worker/functions/open-socket-pair.function", async () => ({
  openSocketPair: (await import("#worker/__tests__/fixtures/fake-socket-pair.fixture"))
    .fakeOpenSocketPair,
}));

vi.mock("#worker/functions/upgrade-response.function", async () => ({
  upgradeResponse: (await import("#worker/__tests__/fixtures/fake-socket-pair.fixture"))
    .fakeUpgradeResponse,
}));

const T0 = Date.parse("2026-12-06T10:00:00.000Z");

/** A logger that records its warnings. */
class RecordingLogger extends Logger {
  readonly warnings: string[] = [];

  debug(): void {}

  info(): void {}

  warn(event: string): void {
    this.warnings.push(event);
  }

  error(): void {}
}

/** The stand-in request container, its namespace, seal and logger, with `path` as the realtime path. */
function setup(path = "/realtime") {
  const rooms = new FakeRoomNamespace();
  worker.bindings = { REALTIME_ROOMS: rooms };
  const config = buildConfig(RealtimeConfig, {
    values: {
      driver: "durable_object",
      tokenSeal: "hmac",
      durableObject: { binding: "REALTIME_ROOMS", path },
    },
    secrets: new (class extends SecretStore {
      get(name: string): string | undefined {
        return name === "REALTIME_TOKEN_KEY" ? "router-test-key-of-32-characters!" : undefined;
      }
    })(),
  });
  const seal = new HmacRealtimeTokenSealDriver(config);
  const logger = new RecordingLogger();
  const bound = new Map<unknown, unknown>([
    [RealtimeConfig, config],
    [RealtimeTokenSeal, seal],
    [Logger, logger],
  ]);
  const container = {
    get: (token: unknown) => bound.get(token),
    has: (token: unknown) => bound.has(token),
  } as unknown as Container;
  return { rooms, seal, logger, container };
}

/** Channel claims for a staff session in `scopeId` (`null` for a platform session). */
function channelClaims(scopeId: string | null = "ten_1", lifetime = 60_000): RealtimeTokenClaims {
  return {
    kind: "channel",
    id: crypto.randomUUID(),
    expiresAt: Date.now() + lifetime,
    session: {
      principalId: "usr_a",
      ...(scopeId === null ? {} : { scopeId }),
      realm: Realm.Staff,
      permissions: ["orders.order.read"],
    },
  };
}

/** Room claims for page `pag_1` in `ten_1`. */
function roomClaims(): RealtimeTokenClaims {
  return { ...channelClaims(), kind: "room", document: "pag_1", mayEdit: true };
}

/** An upgrade request to `path` with `token`. */
function upgrade(path: string, token: string, headers: Record<string, string> = {}): Request {
  return new Request(`https://api.acme.example${path}?token=${encodeURIComponent(token)}`, {
    headers: { upgrade: "websocket", ...headers },
  });
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(T0);
});

afterEach(() => {
  vi.useRealTimers();
});

describe("routeRealtimeUpgrade", () => {
  it("answers undefined for requests that are not realtime upgrades", async () => {
    const { container, seal } = setup();
    const token = seal.seal(channelClaims());
    expect(
      await routeRealtimeUpgrade(
        new Request(`https://api.acme.example/realtime?token=${token}`),
        container,
      ),
    ).toBeUndefined();
    expect(await routeRealtimeUpgrade(upgrade("/orders", token), container)).toBeUndefined();
    expect(
      await routeRealtimeUpgrade(upgrade("/realtime/elsewhere", token), container),
    ).toBeUndefined();
  });

  it("refuses a bad, mismatched or expired token with 4401 and forwards nothing", async () => {
    const { container, seal, rooms } = setup();
    const answers = [
      await routeRealtimeUpgrade(upgrade("/realtime", "forged.token"), container),
      await routeRealtimeUpgrade(upgrade("/realtime", seal.seal(roomClaims())), container),
      await routeRealtimeUpgrade(upgrade("/realtime/room", seal.seal(channelClaims())), container),
      await routeRealtimeUpgrade(
        upgrade("/realtime", seal.seal(channelClaims("ten_1", -1))),
        container,
      ),
    ];
    for (const answer of answers)
      expect(socketOf(answer)).toMatchObject({
        accepted: true,
        closed: { code: 4401, reason: "unauthorised" },
      });
    expect(rooms.requests.size).toBe(0);
  });

  it("joins a channel token to its tenant's object and registers it with its principal's", async () => {
    const { container, seal, rooms } = setup();
    const answer = await routeRealtimeUpgrade(
      upgrade("/realtime", seal.seal(channelClaims()), { [P.admissionHeader]: "forged" }),
      container,
    );
    expect(answer?.headers.get(P.joinedHeader)).toBe("1");
    expect(rooms.state("tenant.ten_1").accepted).toHaveLength(1);
    const [connect] = rooms.requests.get("tenant.ten_1") ?? [];
    const admission = JSON.parse(decodeURIComponent(connect?.headers.get(P.admissionHeader) ?? ""));
    expect(admission).toMatchObject({
      room: "tenant.ten_1",
      claims: { kind: "channel", session: { principalId: "usr_a" } },
      caps: {
        maxMembers: 50,
        maxMessageBytes: 65_536,
        maxMessagesPerSecond: 20,
        idleCloseSeconds: 60,
      },
    });
    const registered = await rooms.state("principal.usr_a").storage.list({ prefix: P.roomPrefix });
    expect([...registered.keys()]).toEqual([`${P.roomPrefix}tenant.ten_1`]);
  });

  it("joins a platform session to its principal's object without registering", async () => {
    const { container, seal, rooms } = setup();
    await routeRealtimeUpgrade(upgrade("/realtime", seal.seal(channelClaims(null))), container);
    expect(rooms.state("principal.usr_a").accepted).toHaveLength(1);
    expect(rooms.requests.get("principal.usr_a")).toHaveLength(1);
  });

  it("joins a room token to its document room on the room path", async () => {
    const { container, seal, rooms } = setup();
    const answer = await routeRealtimeUpgrade(
      upgrade("/realtime/room", seal.seal(roomClaims())),
      container,
    );
    expect(socketOf(answer).frames()).toEqual([
      {
        t: "welcome",
        self: { peerId: expect.any(String), principalId: "usr_a" },
        key: expect.any(String),
      },
    ]);
    expect(rooms.state("room:ten_1:pag_1").accepted).toHaveLength(1);
    expect(rooms.requests.has("principal.usr_a")).toBe(false);
  });

  it("does not register a refused connect", async () => {
    const { container, seal, rooms } = setup();
    const token = seal.seal(channelClaims());
    await routeRealtimeUpgrade(upgrade("/realtime", token), container);
    const again = await routeRealtimeUpgrade(upgrade("/realtime", token), container);
    expect(socketOf(again).closed).toEqual({ code: 4401, reason: "unauthorised" });
    expect(rooms.requests.get("principal.usr_a")).toHaveLength(1);
  });

  it("logs a failed registration and still answers the upgrade", async () => {
    const { container, seal, rooms, logger } = setup();
    rooms.failing.add("principal.usr_a");
    const answer = await routeRealtimeUpgrade(
      upgrade("/realtime", seal.seal(channelClaims())),
      container,
    );
    expect(answer?.headers.get(P.joinedHeader)).toBe("1");
    expect(logger.warnings).toEqual(["realtime.durable_object.register_failed"]);
  });

  it("serves the path realtime.durableObject.path names", async () => {
    const { container, seal, rooms } = setup("/live");
    expect(
      await routeRealtimeUpgrade(upgrade("/realtime", seal.seal(channelClaims())), container),
    ).toBeUndefined();
    await routeRealtimeUpgrade(upgrade("/live/room", seal.seal(roomClaims())), container);
    expect(rooms.state("room:ten_1:pag_1").accepted).toHaveLength(1);
  });

  it("fails on a missing binding", async () => {
    const { container, seal } = setup();
    worker.bindings = {};
    await expect(
      routeRealtimeUpgrade(upgrade("/realtime", seal.seal(channelClaims())), container),
    ).rejects.toThrow(TypeError);
  });
});

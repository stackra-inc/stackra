/**
 * Stackra file contract:
 * Purpose: the parity table of the room protocol: the same inputs run on the engine target (`RealtimeRooms.accept`
 *          with an in-process token) and on the Workers target (`routeRealtimeUpgrade` with an `hmac` token, then
 *          `RealtimeRoomObject`), and every row must give both members the same frames and the same closes: a relay,
 *          a viewer's refused update, an oversized message, the rate cap, a full room, a bad token, a reused token,
 *          malformed messages and a member leaving. The expected close codes are pinned too, so both cannot drift
 *          together.
 * Boundary: test only; the engine side uses recording sockets and the local fanout, the Workers side the in-memory
 *           Durable Object and WebSocket fakes. Peer ids and keys are random on both sides, so frames are compared
 *           with each peer named by its principal and each key masked.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0346 (decisions 4 to 6); ADR 0542 (decision 4).
 */
import { buildConfig } from "@stackra/config";
import { SecretStore } from "@stackra/config/contracts";
import type { Container } from "@stackra/container";
import { Logger, Realm } from "@stackra/contracts";
import { afterEach, beforeEach, describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { RealtimeConfig } from "#config/realtime.config";
import { RealtimeTokenSeal } from "#contracts/ports/realtime-token-seal.port";
import type { RoomGrant } from "#contracts/types/room-grant.type";
import { LocalRealtimeFanoutDriver } from "#core/drivers/local-realtime-fanout.driver";
import { RealtimeRooms } from "#core/services/realtime-rooms.service";
import type { RoomSocket } from "#core/types/room-socket.type";
import { FakeRoomNamespace } from "#worker/__tests__/fixtures/fake-room-objects.fixture";
import { socketOf } from "#worker/__tests__/fixtures/fake-socket-pair.fixture";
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

/** One connected member as a test plays its client. */
interface Member {
  /** The frames it received, decoded. */
  frames: () => unknown[];
  /** The server's close, if any. */
  closed: () => { readonly code: number; readonly reason: string } | undefined;
  /** Sends one text frame. */
  send: (text: string) => Promise<void>;
  /** Closes from the client side. */
  close: () => Promise<void>;
}

/** One target under the table. */
interface Target {
  /** A token for `principalId`'s grant on `pag_1`. */
  issue: (principalId: string, mayEdit?: boolean) => string;
  /** Connects with `token`. */
  connect: (token: string) => Promise<Member>;
}

/** The room caps both targets run with. */
const ROOMS = {
  maxMembers: 2,
  countAcrossInstances: true,
  maxMessageBytes: 64,
  maxMessagesPerSecond: 3,
  idleCloseSeconds: 60,
};

/** The configuration both targets share. */
function configOf(): RealtimeConfig {
  return buildConfig(RealtimeConfig, {
    values: {
      rooms: ROOMS,
      driver: "durable_object",
      tokenSeal: "hmac",
      durableObject: { binding: "ROOMS", path: "/realtime" },
    },
    secrets: new (class extends SecretStore {
      get(name: string): string | undefined {
        return name === "REALTIME_TOKEN_KEY" ? "parity-test-key-of-32-characters!" : undefined;
      }
    })(),
  });
}

/** `principalId`'s grant on `pag_1` in `ten_1`. */
function grantOf(principalId: string, mayEdit: boolean): RoomGrant {
  return {
    session: { principalId, scopeId: "ten_1", realm: Realm.Staff, permissions: [] },
    document: "pag_1",
    mayEdit,
  };
}

/** The engine target: `RealtimeRooms` with in-process tokens over recording sockets. */
function engine(): Target {
  const rooms = new RealtimeRooms(configOf(), new LocalRealtimeFanoutDriver());
  return {
    issue: (principalId, mayEdit = true) => rooms.issueToken(grantOf(principalId, mayEdit)).token,
    connect: async (token) => {
      const sent: string[] = [];
      let closed: { code: number; reason: string } | undefined;
      const listeners: { message: ((event: { data: unknown }) => void)[]; close: (() => void)[] } =
        {
          message: [],
          close: [],
        };
      const socket = {
        send: (data: string) => {
          sent.push(data);
        },
        close: (code?: number, reason?: string) => {
          closed = { code: code ?? 1000, reason: reason ?? "" };
        },
        addEventListener: (type: "message" | "close", listener: never) => {
          listeners[type].push(listener);
        },
      } as unknown as RoomSocket;
      rooms.accept(socket, `/realtime/room?token=${token}`);
      return {
        frames: () => sent.map((text) => JSON.parse(text) as unknown),
        closed: () => closed,
        send: async (text) => {
          for (const listener of listeners.message) listener({ data: text });
        },
        close: async () => {
          for (const listener of listeners.close) listener();
        },
      };
    },
  };
}

/** The Workers target: `hmac` tokens through `routeRealtimeUpgrade` to `RealtimeRoomObject`. */
function workers(): Target {
  const config = configOf();
  const seal = new HmacRealtimeTokenSealDriver(config);
  const issuer = new RealtimeRooms(config, new LocalRealtimeFanoutDriver(), seal);
  const rooms = new FakeRoomNamespace();
  worker.bindings = { ROOMS: rooms };
  const bound = new Map<unknown, unknown>([
    [RealtimeConfig, config],
    [RealtimeTokenSeal, seal],
  ]);
  const container = {
    get: (token: unknown) => bound.get(token),
    has: (token: unknown) => bound.has(token) && token !== Logger,
  } as unknown as Container;
  const object = () => rooms.object("room:ten_1:pag_1");
  return {
    issue: (principalId, mayEdit = true) => issuer.issueToken(grantOf(principalId, mayEdit)).token,
    connect: async (token) => {
      const request = new Request(`https://api.acme.example/realtime/room?token=${token}`, {
        headers: { upgrade: "websocket" },
      });
      const socket = socketOf(await routeRealtimeUpgrade(request, container));
      return {
        frames: () => socket.frames(),
        closed: () => socket.closed,
        send: (text) => object().webSocketMessage(socket, text),
        close: async () => {
          socket.readyState = 3;
          await object().webSocketClose(socket, 1000, "bye", true);
        },
      };
    },
  };
}

/** A member's transcript with peer ids named by principal and keys masked. */
function transcript(members: readonly Member[]): unknown[] {
  const names = new Map<string, string>();
  for (const member of members)
    for (const frame of member.frames()) {
      const self = (frame as { self?: { peerId: string; principalId: string } }).self;
      if (self !== undefined) names.set(self.peerId, self.principalId);
    }
  const text = JSON.stringify(
    members.map((member) => ({ frames: member.frames(), closed: member.closed() ?? null })),
  );
  let masked = text.replaceAll(/"key":"[^"]+"/g, '"key":"<key>"');
  for (const [peerId, principalId] of names) masked = masked.replaceAll(peerId, `<${principalId}>`);
  return JSON.parse(masked) as unknown[];
}

/** One row: what the members do, given a target. */
type Row = (target: Target) => Promise<Member[]>;

/** The table. */
const ROWS: Record<string, Row> = {
  relay: async (target) => {
    const a = await target.connect(target.issue("usr_a"));
    const b = await target.connect(target.issue("usr_b"));
    await a.send(JSON.stringify({ t: "presence", data: { name: "Ada" } }));
    await b.send(JSON.stringify({ t: "update", data: "AAEC" }));
    return [a, b];
  },
  "viewer update": async (target) => {
    const viewer = await target.connect(target.issue("usr_a", false));
    const b = await target.connect(target.issue("usr_b"));
    await viewer.send(JSON.stringify({ t: "update", data: "AAEC" }));
    await viewer.send(JSON.stringify({ t: "awareness", data: { x: 1 } }));
    return [viewer, b];
  },
  oversized: async (target) => {
    const a = await target.connect(target.issue("usr_a"));
    const b = await target.connect(target.issue("usr_b"));
    await a.send(JSON.stringify({ t: "presence", data: "x".repeat(80) }));
    return [a, b];
  },
  "rate cap": async (target) => {
    const a = await target.connect(target.issue("usr_a"));
    const b = await target.connect(target.issue("usr_b"));
    for (let index = 0; index < 4; index += 1)
      await a.send(JSON.stringify({ t: "presence", data: index }));
    return [a, b];
  },
  "full room": async (target) => {
    const a = await target.connect(target.issue("usr_a"));
    const b = await target.connect(target.issue("usr_b"));
    const c = await target.connect(target.issue("usr_c"));
    return [a, b, c];
  },
  "bad token": async (target) => [await target.connect("not-a-token")],
  "reused token": async (target) => {
    const token = target.issue("usr_a");
    return [await target.connect(token), await target.connect(token)];
  },
  malformed: async (target) => {
    const a = await target.connect(target.issue("usr_a"));
    const b = await target.connect(target.issue("usr_b"));
    await a.send("{not json");
    await a.send(JSON.stringify({ t: "welcome", data: 1 }));
    await a.send(JSON.stringify({ t: "presence" }));
    return [a, b];
  },
  leave: async (target) => {
    const a = await target.connect(target.issue("usr_a"));
    const b = await target.connect(target.issue("usr_b"));
    await a.close();
    return [a, b];
  },
};

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(Date.parse("2026-12-06T10:00:00.000Z"));
});

afterEach(() => {
  vi.useRealTimers();
});

describe("room protocol parity: engine and Workers", () => {
  for (const [name, row] of Object.entries(ROWS))
    it(`gives the same frames and closes: ${name}`, async () => {
      expect(transcript(await row(workers()))).toEqual(transcript(await row(engine())));
    });

  it("closes with the engine's codes", async () => {
    const closes = async (row: Row): Promise<unknown[]> =>
      (await row(workers())).map((member) => member.closed() ?? null);
    expect(await closes(ROWS["oversized"] as Row)).toEqual([
      { code: 4429, reason: "room_limit_reached" },
      null,
    ]);
    expect(await closes(ROWS["full room"] as Row)).toEqual([
      null,
      null,
      { code: 4429, reason: "room_limit_reached" },
    ]);
    expect(await closes(ROWS["bad token"] as Row)).toEqual([
      { code: 4401, reason: "unauthorised" },
    ]);
    expect(await closes(ROWS["reused token"] as Row)).toEqual([
      null,
      { code: 4401, reason: "unauthorised" },
    ]);
  });
});

/**
 * Stackra file contract:
 * Purpose: runs the shared `RealtimeDriver` suite (`runRealtimeDriverConformance`) on the `durable_object` driver in
 *          the unit tier: subscribers connect as a client would (an `hmac` token from `RealtimeHub`, through
 *          `routeRealtimeUpgrade`, into real `RealtimeRoomObject`s), and `realtime.across-instances` publishes from a
 *          second driver instance over the same namespace (two isolates, one Durable Object). No case is skipped.
 * Boundary: test only; the namespace and the WebSocket pair are the in-memory fakes. The `worker` tier runs the same
 *           suite through Miniflare once its harness lands (ADR 0542 decision 10).
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0142; ADR 0542 (decision 10).
 */
import { buildConfig } from "@stackra/config";
import { SecretStore } from "@stackra/config/contracts";
import type { Container } from "@stackra/container";
import { Logger, Realm } from "@stackra/contracts";
import { describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { RealtimeConfig } from "#config/realtime.config";
import { RealtimeTokenSeal } from "#contracts/ports/realtime-token-seal.port";
import type { RealtimeSession } from "#contracts/types/realtime-session.type";
import { RealtimeHub } from "#core/services/realtime-hub.service";
import { REALTIME_CONFORMANCE_PERMISSION } from "#testing/constants/realtime-conformance-permission.constant";
import { runRealtimeDriverConformance } from "#testing/functions/run-realtime-driver-conformance.function";
import type { RealtimeConformanceSubject } from "#testing/types/realtime-conformance-subject.type";
import { FakeRoomNamespace } from "#worker/__tests__/fixtures/fake-room-objects.fixture";
import { socketOf } from "#worker/__tests__/fixtures/fake-socket-pair.fixture";
import { DurableObjectRealtimeDriver } from "#worker/drivers/durable-object-realtime.driver";
import { HmacRealtimeTokenSealDriver } from "#worker/drivers/hmac-realtime-token-seal.driver";
import { routeRealtimeUpgrade } from "#worker/functions/route-realtime-upgrade.function";
import { subscriberRoomOf } from "#worker/functions/subscriber-room-of.function";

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

/** A logger that drops everything. */
class QuietLogger extends Logger {
  debug(): void {}

  info(): void {}

  warn(): void {}

  error(): void {}
}

/** The session that may receive the suite's broadcasts on `channel`. */
function sessionFor(channel: string): RealtimeSession {
  const [audience, id] = channel.split(".") as [string, string];
  return audience === "tenant"
    ? {
        principalId: "usr_cf",
        scopeId: id,
        realm: Realm.Staff,
        permissions: [REALTIME_CONFORMANCE_PERMISSION],
      }
    : { principalId: id, permissions: [REALTIME_CONFORMANCE_PERMISSION] };
}

/** The `durable_object` driver over a fresh namespace, subscribers through the upgrade hook, and a sibling driver. */
async function durableObjectSubject(): Promise<RealtimeConformanceSubject> {
  const rooms = new FakeRoomNamespace();
  worker.bindings = { REALTIME_ROOMS: rooms };
  const config = buildConfig(RealtimeConfig, {
    values: { driver: "durable_object", tokenSeal: "hmac" },
    secrets: new (class extends SecretStore {
      get(name: string): string | undefined {
        return name === "REALTIME_TOKEN_KEY" ? "conformance-key-of-32-characters!" : undefined;
      }
    })(),
  });
  const seal = new HmacRealtimeTokenSealDriver(config);
  const hub = new RealtimeHub(config, seal);
  const logger = new QuietLogger();
  const bound = new Map<unknown, unknown>([
    [RealtimeConfig, config],
    [RealtimeTokenSeal, seal],
    [Logger, logger],
  ]);
  const container = {
    get: (token: unknown) => bound.get(token),
    has: (token: unknown) => bound.has(token),
  } as unknown as Container;
  return {
    driver: new DurableObjectRealtimeDriver(config, logger),
    connect: async (channel) => {
      const session = sessionFor(channel);
      const { token } = hub.issueToken(session);
      const request = new Request(
        `https://api.acme.example/realtime?token=${encodeURIComponent(token)}`,
        {
          headers: { upgrade: "websocket" },
        },
      );
      const socket = socketOf(await routeRealtimeUpgrade(request, container));
      return {
        received: () => socket.frames(),
        close: () => {
          socket.readyState = 3;
          void rooms.object(subscriberRoomOf(session)).webSocketClose(socket, 1000, "", true);
        },
      };
    },
    sibling: () => new DurableObjectRealtimeDriver(config, logger),
  };
}

describe("DurableObjectRealtimeDriver conformance", () => {
  it("passes every case of the shared suite", async () => {
    const results = await runRealtimeDriverConformance(durableObjectSubject);
    expect(results.map((result) => result.caseId)).toHaveLength(4);
    expect(results.flatMap((result) => result.mismatches)).toEqual([]);
  });
});

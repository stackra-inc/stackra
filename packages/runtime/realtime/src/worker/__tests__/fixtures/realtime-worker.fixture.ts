/**
 * Stackra file contract:
 * Purpose: test fixture: a minimal Worker module for the `worker` tier: it exports `RealtimeRoomObject` and a `fetch`
 *          that issues a sealed subscribe token (`POST /issue`), routes the realtime upgrade through
 *          `routeRealtimeUpgrade`, and publishes a broadcast through `DurableObjectRealtimeDriver` (`POST /publish`),
 *          so `realtime-room.worker.test.ts` drives a real WebSocket, the real hibernation API, real object storage
 *          and `node:crypto` under `nodejs_compat` on workerd through Miniflare.
 * Boundary: test only, bundled by the `worker` tier harness (it is not part of any entry). Its container is a stand-in
 *           with the config built from the Worker's bindings, the `hmac` seal and a silent logger; the token
 *           endpoint stands in for a product's authenticated endpoint and is never shipped.
 * Runtime: worker
 * Governing contract: ADR 0022; ADR 0542 (decisions 4 and 10).
 */
import { buildConfig } from "@stackra/config";
import { SecretStore } from "@stackra/config/contracts";
import type { Container } from "@stackra/container";
import { Logger, Realm } from "@stackra/contracts";

import { RealtimeConfig } from "#config/realtime.config";
import { RealtimeTokenSeal } from "#contracts/ports/realtime-token-seal.port";
import type { RealtimeBroadcast } from "#contracts/types/realtime-broadcast.type";
import { RealtimeHub } from "#core/services/realtime-hub.service";
import { DurableObjectRealtimeDriver } from "#worker/drivers/durable-object-realtime.driver";
import { HmacRealtimeTokenSealDriver } from "#worker/drivers/hmac-realtime-token-seal.driver";
import { routeRealtimeUpgrade } from "#worker/functions/route-realtime-upgrade.function";

export { RealtimeRoomObject } from "#worker/objects/realtime-room.object";

/** A logger that drops everything. */
class SilentLogger extends Logger {
  debug(): void {}

  info(): void {}

  warn(): void {}

  error(): void {}
}

/** The stand-in container of one request. */
function containerOf(env: Record<string, unknown>) {
  const config = buildConfig(RealtimeConfig, {
    env,
    values: { driver: "durable_object", tokenSeal: "hmac" },
    secrets: new (class extends SecretStore {
      get(name: string): string | undefined {
        const value = env[name];
        return typeof value === "string" ? value : undefined;
      }
    })(),
  });
  const seal = new HmacRealtimeTokenSealDriver(config);
  const logger = new SilentLogger();
  const bound = new Map<unknown, unknown>([
    [RealtimeConfig, config],
    [RealtimeTokenSeal, seal],
    [Logger, logger],
  ]);
  const container = {
    get: (token: unknown) => bound.get(token),
    has: (token: unknown) => bound.has(token),
  } as unknown as Container;
  return { config, seal, logger, container };
}

export default {
  async fetch(request: Request, env: Record<string, unknown>): Promise<Response> {
    const { config, seal, logger, container } = containerOf(env);
    const url = new URL(request.url);
    if (request.method === "POST" && url.pathname === "/issue") {
      const { principalId, scopeId } = (await request.json()) as {
        principalId: string;
        scopeId: string;
      };
      const issued = new RealtimeHub(config, seal).issueToken({
        principalId,
        scopeId,
        realm: Realm.Staff,
        permissions: ["orders.order.read"],
      });
      return Response.json({ token: issued.token });
    }
    if (request.method === "POST" && url.pathname === "/publish") {
      const broadcast = (await request.json()) as RealtimeBroadcast;
      return Response.json({
        reached: await new DurableObjectRealtimeDriver(config, logger).publish(broadcast),
      });
    }
    return (await routeRealtimeUpgrade(request, container)) ?? new Response(null, { status: 404 });
  },
};

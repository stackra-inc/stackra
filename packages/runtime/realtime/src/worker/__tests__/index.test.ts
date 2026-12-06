/**
 * Stackra file contract:
 * Purpose: the consumer contract of the `./worker` entry: the generated Workers entry imports the Durable Object
 *          driver, the `hmac` token seal, `RealtimeRoomObject` and `routeRealtimeUpgrade` from it, nothing else is a
 *          value, the driver and seal implement their ports, and the upgrade hook has the `WorkerUpgradeHandler` shape.
 * Boundary: test only; imports the stand-in barrel through its `#worker` alias, with `cloudflare:workers` mocked.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0294 (decision 15); ADR 0542.
 */
import type { Container } from "@stackra/container";
import { describe, expect, expectTypeOf, it } from "@stackra/testing";
import { vi } from "vitest";

import { RealtimeDriver } from "#contracts/ports/realtime-driver.port";
import { RealtimeTokenSeal } from "#contracts/ports/realtime-token-seal.port";
import * as worker from "#worker/index";

vi.mock("#worker/functions/worker-binding.function", () => ({ workerBinding: () => undefined }));

describe("@stackra/realtime/worker", () => {
  it("exports exactly its values", () => {
    expect(Object.keys(worker).sort()).toEqual([
      "DurableObjectRealtimeDriver",
      "HmacRealtimeTokenSealDriver",
      "RealtimeRoomObject",
      "routeRealtimeUpgrade",
    ]);
  });

  it("implements the ports and the upgrade hook's shape", () => {
    expect(worker.DurableObjectRealtimeDriver.prototype).toBeInstanceOf(RealtimeDriver);
    expect(worker.HmacRealtimeTokenSealDriver.prototype).toBeInstanceOf(RealtimeTokenSeal);
    expectTypeOf(worker.routeRealtimeUpgrade).toExtend<
      (request: Request, container: Container, invocation: never) => Promise<Response | undefined>
    >();
  });
});

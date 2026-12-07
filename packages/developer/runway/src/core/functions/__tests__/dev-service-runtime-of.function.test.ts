/**
 * Stackra file contract:
 * Purpose: unit tests of `devServiceRuntimeOf`: the dev environment sending services to `cloudflare-workers` runs the
 *          service on local workerd, the member's own runway over the root's; the hosting preset alone, another
 *          destination, no runway and a malformed document keep the engine.
 * Boundary: test only; pure.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0542 (decisions 1 and 2); STA-3294 (Q10).
 */
import { describe, expect, it } from "@stackra/testing";

import { DevServiceRuntime } from "#core/enums/dev-service-runtime.enum";
import { devServiceRuntimeOf } from "#core/functions/dev-service-runtime-of.function";

/** A runway whose dev environment sends services to `services`. */
const devTo = (services: string): unknown => ({
  environments: { dev: { destinations: { services } } },
});

describe("devServiceRuntimeOf", () => {
  it("runs on Workers when the root's dev environment sends services there", () => {
    expect(devServiceRuntimeOf(undefined, devTo("cloudflare-workers"))).toBe(
      DevServiceRuntime.Worker,
    );
  });

  it("lets the member's runway decide over the root's", () => {
    expect(devServiceRuntimeOf(devTo("cloudflare-workers"), devTo("compose"))).toBe(
      DevServiceRuntime.Worker,
    );
    expect(devServiceRuntimeOf(devTo("compose"), devTo("cloudflare-workers"))).toBe(
      DevServiceRuntime.Engine,
    );
  });

  it("keeps the engine for the hosting preset alone, another destination, no runway or a broken one", () => {
    // `hosting: cloudflare` sends deployed environments only; dev never ships.
    expect(
      devServiceRuntimeOf(undefined, { hosting: "cloudflare", environments: { dev: {} } }),
    ).toBe(DevServiceRuntime.Engine);
    expect(devServiceRuntimeOf(undefined, devTo("compose"))).toBe(DevServiceRuntime.Engine);
    expect(devServiceRuntimeOf(undefined, undefined)).toBe(DevServiceRuntime.Engine);
    expect(devServiceRuntimeOf("not a mapping", ["nor", "this"])).toBe(DevServiceRuntime.Engine);
  });
});

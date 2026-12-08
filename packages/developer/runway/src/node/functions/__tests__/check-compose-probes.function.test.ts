/**
 * Stackra file contract:
 * Purpose: unit tests of `checkComposeProbes` and `composeProbeOriginsOf` (STA-3273, plan A17), over a real HTTP
 *          server on the loopback interface: both probe routes answering as gen's do (200, the healthy `status`,
 *          `cache-control: no-store`) on every origin is `up`, with each route asked once per origin; a 503 readyz, a
 *          body that is not JSON, the wrong `status`, a missing `no-store`, a 404 (no probe route) and a closed port
 *          are each `down`, naming the origin and the route; no origin at all is `down`. The origins are one per
 *          replica of the probe owner: the first port for one image, and the owner's own run of ports for an app of
 *          several members, none when its facts name no owner.
 * Boundary: test only; listens on 127.0.0.1 and a port the system picks; temporary repositories; no Docker.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0190 (health); ADR 0091 (amendment of 2026-12-05); STA-3273.
 */
import { readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { HealthStatus } from "@stackra/contracts";
import { afterEach, describe, expect, it } from "@stackra/testing";

import { COMPOSE_FACTS } from "#core/functions/__tests__/fixtures/compose-facts.fixture";
import { composeRepository } from "#node/functions/__tests__/fixtures/compose-repository.fixture";
import { HEALTHY, probeServer } from "#node/functions/__tests__/fixtures/probe-server.fixture";
import { checkComposeProbes } from "#node/functions/check-compose-probes.function";
import { composeProbeOriginsOf } from "#node/functions/compose-probe-origins-of.function";
import { readComposeContext } from "#node/functions/read-compose-context.function";

/** The servers a case started, closed after it. */
const servers: { close: () => Promise<void> }[] = [];

afterEach(async () => {
  for (const server of servers.splice(0)) await server.close();
});

/** A started probe server, closed after the case. */
async function started(...args: Parameters<typeof probeServer>) {
  const server = await probeServer(...args);
  servers.push(server);
  return server;
}

describe("checkComposeProbes", () => {
  it("is up when every origin serves both probe routes as gen's do, asking each once", async () => {
    const first = await started();
    const second = await started();
    expect(await checkComposeProbes([first.origin, second.origin])).toEqual({
      status: HealthStatus.Up,
    });
    for (const server of [first, second])
      expect(server.requests).toEqual(["GET /healthz", "GET /readyz"]);
  });

  it("is down on a 503 readyz, naming the origin and the route", async () => {
    const server = await started({
      ...HEALTHY,
      "/readyz": { status: 503, body: JSON.stringify({ status: "not ready" }) },
    });
    const report = await checkComposeProbes([server.origin]);
    expect(report.status).toBe(HealthStatus.Down);
    expect(report.detail).toBe(`${server.origin}/readyz answered 503`);
  });

  it("is down on an answer that is not the probe route's: no JSON, the wrong status, no no-store, a 404", async () => {
    const plain = await started({
      ...HEALTHY,
      "/healthz": { status: 200, body: "ok", headers: { "cache-control": "no-store" } },
    });
    expect((await checkComposeProbes([plain.origin])).detail).toContain("no JSON body");

    const wrong = await started({
      ...HEALTHY,
      "/healthz": {
        status: 200,
        body: JSON.stringify({ status: "down" }),
        headers: { "cache-control": "no-store" },
      },
    });
    expect((await checkComposeProbes([wrong.origin])).detail).toContain(
      "answered status down, not up",
    );

    const cached = await started({
      ...HEALTHY,
      "/readyz": { status: 200, body: JSON.stringify({ status: "ready" }) },
    });
    expect((await checkComposeProbes([cached.origin])).detail).toContain(
      "without cache-control: no-store",
    );

    const missing = await started({});
    const report = await checkComposeProbes([missing.origin]);
    expect(report.status).toBe(HealthStatus.Down);
    expect(report.detail).toBe(
      `${missing.origin}/healthz answered 404; ${missing.origin}/readyz answered 404`,
    );
  });

  it("is down when nothing listens on the port, and when there is no origin at all", async () => {
    const server = await probeServer();
    await server.close();
    const report = await checkComposeProbes([server.origin], { timeoutMs: 2000 });
    expect(report.status).toBe(HealthStatus.Down);
    expect(report.detail).toContain(`${server.origin}/healthz did not answer`);
    expect(await checkComposeProbes([])).toMatchObject({
      status: HealthStatus.Down,
      detail: expect.stringContaining("no member serves the probe routes"),
    });
  });
});

describe("composeProbeOriginsOf", () => {
  it("answers the first port for one image, one origin per replica", () => {
    // No image record: the environment runs one image, which owns the probe routes.
    const root = composeRepository();
    const runway = join(root, "runway.yaml");
    // infra.app.replicas: 2 under production's infra block, beside its gateway port.
    const replicas = "        port: 18080\n      app:\n        replicas: 2\n";
    writeFileSync(runway, readFileSync(runway, "utf8").replace("        port: 18080\n", replicas));
    expect(composeProbeOriginsOf(readComposeContext(root, "production"))).toEqual([
      "http://127.0.0.1:18080",
      "http://127.0.0.1:18081",
    ]);
  });

  it("answers the probe owner's own run of ports for an app of several members, and none without an owner", () => {
    const root = composeRepository({ image: true });
    // The image record holds one image per member, so each member runs as its own service: catalogue first.
    expect(composeProbeOriginsOf(readComposeContext(root, "production"))).toEqual([
      "http://127.0.0.1:18080",
    ]);
    const facts = join(root, ".stackra/build/app/stackra-build.json");
    writeFileSync(facts, JSON.stringify({ ...COMPOSE_FACTS, probes: "channels" }));
    expect(composeProbeOriginsOf(readComposeContext(root, "production"))).toEqual([
      "http://127.0.0.1:18081",
    ]);
    const { probes: _probes, ...unowned } = COMPOSE_FACTS;
    writeFileSync(facts, JSON.stringify(unowned));
    expect(composeProbeOriginsOf(readComposeContext(root, "production"))).toEqual([]);
    rmSync(root, { recursive: true, force: true });
  });
});

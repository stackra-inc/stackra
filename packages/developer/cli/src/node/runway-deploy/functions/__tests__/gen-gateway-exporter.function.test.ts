/**
 * Stackra file contract:
 * Purpose: the contract test of gen's gateway module and Runway's gateway (STA-3827): gen writes the module where
 *          Runway's deploy config names it (`GATEWAY_FILES.entry` equals `WORKER_GATEWAY.files.entry`); the plan
 *          Runway builds from runway.yaml and each service's Workers facts (`gatewayPlanOf`) is one gen writes, and the
 *          written module routes a call to the binding Runway's config gives the service (`renderGatewayConfig`), so
 *          the two halves agree on names, mounts and routes.
 * Boundary: test only; writes into a temporary folder and imports the module there.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0542 (amendment of 2026-12-09); STA-3827.
 */
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

import { GATEWAY_FILES } from "@stackra/gen";
import { WORKER_GATEWAY, gatewayPlanOf, renderGatewayConfig } from "@stackra/runway";
import type { WorkerBuildFacts } from "@stackra/runway";
import { describe, expect, it } from "@stackra/testing";

import { genGatewayExporter } from "#node/runway-deploy/functions/gen-gateway-exporter.function";

/** The facts of a service with one route. */
const facts = (member: string, path: string): WorkerBuildFacts =>
  ({
    member,
    probes: { health: "/healthz", ready: "/readyz" },
    routes: [{ method: "GET", path, endpoint: `${member}.thing.list@1`, anonymous: false }],
  }) as unknown as WorkerBuildFacts;

describe("gen's gateway module and Runway's gateway", () => {
  it("write and name the module at one path", () => {
    expect(GATEWAY_FILES.entry).toBe(WORKER_GATEWAY.files.entry);
  });

  it("agree on bindings, mounts and routes", async () => {
    // The parsed target block, as the provider's schema leaves it after its defaults.
    const settings = {
      members: {
        billing: { path: "services/billing", service: { name: "billing-{member}-{environment}" } },
        usage: { path: "services/usage", service: { name: "{member}-{environment}" } },
      },
      gateway: {
        enabled: true,
        name: "billing-gateway-{environment}",
        routes: { usage: { mount: "/metering" } },
      },
    } as unknown as Parameters<typeof gatewayPlanOf>[0];
    const plan = gatewayPlanOf(settings, (member) =>
      facts(member, member === "billing" ? "/app/memberships" : "/app/quotas"),
    );
    const root = mkdtempSync(join(tmpdir(), "stackra-gateway-contract-"));
    await genGatewayExporter()(root, plan);
    const config = renderGatewayConfig(settings, "staging", {}, "worker.js") as {
      name: string;
      services: { binding: string; service: string }[];
    };
    expect(config.name).toBe("billing-gateway-staging");
    expect(config.services).toEqual([
      { binding: "SVC_BILLING", service: "billing-billing-staging" },
      { binding: "SVC_USAGE", service: "usage-staging" },
    ]);
    // The written module is plain JavaScript; a copy with the .mjs extension imports as an ES module here.
    const { copyFileSync } = await import("node:fs");
    const module = join(root, "worker.mjs");
    copyFileSync(join(root, WORKER_GATEWAY.files.entry), module);
    const gateway = (
      (await import(/* @vite-ignore */ pathToFileURL(module).href)) as {
        default: { fetch: (request: Request, env: Record<string, unknown>) => Promise<Response> };
      }
    ).default;
    const seen: string[] = [];
    const env = Object.fromEntries(
      config.services.map(({ binding }) => [
        binding,
        {
          fetch: async (request: Request) => {
            seen.push(`${binding} ${request.url}`);
            return new Response("ok");
          },
        },
      ]),
    );
    await gateway.fetch(new Request("https://api.example.com/metering/app/quotas"), env);
    await gateway.fetch(new Request("https://api.example.com/billing/app/memberships"), env);
    expect(seen).toEqual([
      "SVC_USAGE https://usage.gateway.internal/app/quotas",
      "SVC_BILLING https://billing.gateway.internal/app/memberships",
    ]);
  });
});

/**
 * Stackra file contract:
 * Purpose: the contract test of gen's gateway module and Runway's gateway (STA-3827): gen writes the module where
 *          Runway's deploy config names it (`GATEWAY_FILES.entry` equals `WORKER_GATEWAY.files.entry`); the plan
 *          Runway builds from runway.yaml and each service's Workers facts (`gatewayPlanOf`) is one gen writes, and the
 *          written module routes a call to the binding Runway's config gives the service (`renderGatewayConfig`), so
 *          the two halves agree on names, mounts and routes. With `auth.mode: verify` (STA-3827, phase 2), the
 *          admission the module sends and the caller it signs onto the call both verify with @stackra/app's
 *          `verifyGatewayMessage` under the same key, so gen's plain-JavaScript signer and the services' check agree.
 * Boundary: test only; writes into a temporary folder and imports the module there.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0542 (amendment of 2026-12-09); STA-3827.
 */
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

import { GATEWAY_FILES } from "@stackra/gen";
import { GATEWAY_CALL } from "@stackra/app";
import { GatewayHeader } from "@stackra/app/contracts";
import {
  MemoryEdgeNonceStoreDriver,
  MemoryEdgeSigningKeysDriver,
  verifyGatewayMessage,
} from "@stackra/app/server";
import {
  WORKER_GATEWAY,
  WORKER_GATEWAY_SETTINGS_SCHEMA,
  gatewayPlanOf,
  renderGatewayConfig,
} from "@stackra/runway";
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
      gateway: WORKER_GATEWAY_SETTINGS_SCHEMA.parse({
        name: "billing-gateway-{environment}",
        routes: { usage: { mount: "/metering" } },
      }),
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

  it("sign admissions and callers as @stackra/app verifies them", async () => {
    const settings = {
      members: {
        billing: { path: "services/billing", service: { name: "{member}-{environment}" } },
      },
      gateway: WORKER_GATEWAY_SETTINGS_SCHEMA.parse({ auth: { mode: "verify" } }),
    } as unknown as Parameters<typeof gatewayPlanOf>[0];
    const root = mkdtempSync(join(tmpdir(), "stackra-gateway-auth-contract-"));
    await genGatewayExporter()(
      root,
      gatewayPlanOf(settings, (member) => facts(member, "/app/memberships")),
    );
    const { copyFileSync } = await import("node:fs");
    const module = join(root, "worker.mjs");
    copyFileSync(join(root, WORKER_GATEWAY.files.entry), module);
    const gateway = (
      (await import(/* @vite-ignore */ pathToFileURL(module).href)) as {
        default: { fetch: (request: Request, env: Record<string, unknown>) => Promise<Response> };
      }
    ).default;
    // The service's trust: the same key the gateway signs with, and one nonce store.
    const keys = new MemoryEdgeSigningKeysDriver();
    keys.secrets = ["shared-key"];
    const trust = { keys, nonces: new MemoryEdgeNonceStoreDriver(), maxAge: 60 };
    const verified: string[] = [];
    const billing = {
      fetch: async (request: Request) => {
        const url = new URL(request.url);
        if (url.pathname === GATEWAY_CALL.admitRoute) {
          const body = await request.text();
          if (
            await verifyGatewayMessage(
              request.headers,
              {
                label: GATEWAY_CALL.labels.admit,
                method: "POST",
                path: url.pathname,
                payload: body,
              },
              trust,
            )
          )
            verified.push("admission");
          return Response.json({ caller: { actor: { kind: "user", id: "usr_1" } } });
        }
        if (
          await verifyGatewayMessage(
            request.headers,
            {
              label: GATEWAY_CALL.labels.actor,
              method: request.method,
              path: url.pathname + url.search,
              payload: request.headers.get(GatewayHeader.Actor) ?? "",
            },
            trust,
          )
        )
          verified.push("caller");
        return new Response("ok");
      },
    };
    const answer = await gateway.fetch(
      new Request("https://api.example.com/billing/app/memberships?page=2", {
        headers: { authorization: "Bearer token" },
      }),
      { SVC_BILLING: billing, STACKRA_EDGE_SIGNING_KEYS: "shared-key" },
    );
    expect(answer.status).toBe(200);
    expect(verified).toEqual(["admission", "caller"]);
  });
});

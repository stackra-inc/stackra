/**
 * Stackra file contract:
 * Purpose: unit tests of `workersTarget` (`stackra create --target workers`, ADR 0542): the root runway gets the
 *          `cloudflare` hosting preset, each deployed environment the Workers target's preset (`WORKERS_SERVICE_CONFIG`,
 *          the edge nonce store on the Durable Object cache and the outbox's `broker` publisher included) as service
 *          config defaults (an
 *          environment with its own destinations names `cloudflare-workers` there), dev names `cloudflare-workers` with
 *          the same preset (so `stackra dev` runs on local workerd with no Docker, STA-3294 Q10), each service
 *          becomes a generated service member with its Hyperdrive id named by an env var, comments are kept, and a
 *          starter with no root runway is returned unchanged. Each service also gets the local runtime's
 *          devDependencies (wrangler, pglite-socket and its PGlite peer) and the workspace the catalog entries and the
 *          workerd build they need, without touching what the starter already declares (STA-3707), and the packages of
 *          the Durable Object classes the preset binds as dependencies (STA-3765). A service that installs
 *          `@stackra/tenancy` brings its package preset: the secret KeyProvider and postgres store in every environment
 *          and the root key in its member's Secrets Store refs; a starter without it gets neither (STA-3671).
 * Boundary: test only; pure, in-memory files.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0542 (decisions 2, 4 and 9); ADR 0515; STA-3294 (Q10).
 */
import { describe, expect, it } from "@stackra/testing";
import { parse } from "yaml";

import { WORKERS_DEV_CATALOGS } from "#node/create/constants/workers-dev-catalogs.constant";
import { WORKERS_DEV_DEPENDENCIES } from "#node/create/constants/workers-dev-dependencies.constant";
import { workersRuntimeDependencies } from "#node/create/functions/workers-runtime-dependencies.function";
import { workersTarget } from "#node/create/functions/workers-target.function";

const encoder = new TextEncoder();
const decoder = new TextDecoder();

/** A starter with a commented root runway, two services and an app. */
const STARTER = new Map<string, Uint8Array>([
  [
    "runway.yaml",
    encoder.encode(
      [
        "# The root runway.",
        "version: 3",
        "project: acme",
        "environments:",
        "  dev: {}",
        "  staging:",
        "    region: me",
        "  production:",
        "    region: me",
        "    destinations:",
        "      services: compose",
        "",
      ].join("\n"),
    ),
  ],
  [
    "services/example/package.json",
    encoder.encode(
      JSON.stringify({
        name: "@acme/service-example",
        devDependencies: { vitest: "catalog:quality", "@types/node": "catalog:" },
      }),
    ),
  ],
  [
    "pnpm-workspace.yaml",
    encoder.encode(
      [
        "# The workspace.",
        "catalogMode: strict",
        "catalogs:",
        "  default:",
        "    zod: 4.6.7",
        '    "@electric-sql/pglite": 0.5.15',
        "  deploy:",
        "    eas-cli: 25.3.0",
        "allowBuilds:",
        "  esbuild: true",
        "",
      ].join("\n"),
    ),
  ],
  ["services/notes-api/package.json", encoder.encode("{}")],
  ["apps/web/package.json", encoder.encode("{}")],
]);

/** The value at `keys` under `value`, or `undefined`. */
function dig(value: unknown, ...keys: readonly string[]): unknown {
  let at = value;
  for (const key of keys)
    at = typeof at === "object" && at !== null ? (at as Record<string, unknown>)[key] : undefined;
  return at;
}

describe("workersTarget", () => {
  it("sends the deployed environments' services to Workers with the Workers drivers", () => {
    const text = decoder.decode(workersTarget(STARTER).get("runway.yaml"));
    const runway: unknown = parse(text);
    expect(text.startsWith("# The root runway.")).toBe(true);
    expect(dig(runway, "hosting")).toBe("cloudflare");
    const preset = {
      queue: { driver: "cloudflare_queues", broker: { driver: "cloudflare_queues" } },
      database: { driver: "hyperdrive" },
      locking: { driver: "durable_object" },
      // The edge guard's nonces on the Durable Object cache, so a replay is refused in every isolate
      cache: { driver: "durable_object" },
      "app.edge": { nonces: "cache" },
      // Integration events through the broker driver, the one EventPublisher a Worker loads (STA-3846)
      outbox: { publisher: "broker" },
    };
    expect(dig(runway, "environments", "staging", "defaults", "service", "config")).toEqual(preset);
    // Dev takes no hosting preset, so it names Workers itself: `stackra dev` serves on local workerd, no Docker.
    expect(dig(runway, "environments", "dev")).toEqual({
      destinations: { services: "cloudflare-workers" },
      defaults: { service: { config: preset } },
    });
    // Production writes its own destinations, so it names the Workers target there.
    expect(dig(runway, "environments", "production", "destinations")).toEqual({
      services: "cloudflare-workers",
    });
    expect(dig(runway, "targets", "cloudflare-workers")).toEqual({
      compatibilityDate: "2026-10-06",
      members: {
        example: {
          path: "services/example",
          service: { hyperdrive: { id: "EXAMPLE_HYPERDRIVE_ID" } },
        },
        "notes-api": {
          path: "services/notes-api",
          service: { hyperdrive: { id: "NOTES_API_HYPERDRIVE_ID" } },
        },
      },
    });
  });

  it("adds a package's Workers preset and its Secrets Store refs for the services that install it (STA-3671)", () => {
    const tenancy = new Map(STARTER);
    tenancy.set(
      "services/notes-api/package.json",
      encoder.encode(JSON.stringify({ dependencies: { "@stackra/tenancy": "catalog:stackra" } })),
    );
    const runway: unknown = parse(decoder.decode(workersTarget(tenancy).get("runway.yaml")));
    // The secret KeyProvider and the postgres store, the only ones gen lets a Worker take, in every environment.
    for (const environment of ["dev", "staging", "production"])
      expect(
        dig(
          runway,
          "environments",
          environment,
          "defaults",
          "service",
          "config",
          "tenancy.tenant_keys",
        ),
      ).toEqual({ driver: "secret", store: "postgres" });
    // The root key from the Secrets Store, a store secret per environment, the store id named by an env var.
    expect(dig(runway, "targets", "cloudflare-workers", "members", "notes-api", "service")).toEqual(
      {
        hyperdrive: { id: "NOTES_API_HYPERDRIVE_ID" },
        secretsStore: {
          storeId: "NOTES_API_SECRETS_STORE_ID",
          secrets: { STACKRA_TENANT_ROOT_KEYS: "notes_api_{environment}_stackra_tenant_root_keys" },
        },
      },
    );
    // A service that does not install the package binds no secret of it.
    expect(dig(runway, "targets", "cloudflare-workers", "members", "example", "service")).toEqual({
      hyperdrive: { id: "EXAMPLE_HYPERDRIVE_ID" },
    });
  });

  it("puts realtime on the durable_object driver for a service that installs it, with no secret (STA-3944)", () => {
    const realtime = new Map(STARTER);
    realtime.set(
      "services/notes-api/package.json",
      encoder.encode(JSON.stringify({ dependencies: { "@stackra/realtime": "catalog:stackra" } })),
    );
    const runway: unknown = parse(decoder.decode(workersTarget(realtime).get("runway.yaml")));
    // A deployed environment refuses the per-process memory driver (ADR 0541 amendment of 2026-12-09).
    for (const environment of ["dev", "staging", "production"])
      expect(
        dig(runway, "environments", environment, "defaults", "service", "config", "realtime"),
      ).toEqual({ driver: "durable_object" });
    expect(dig(runway, "targets", "cloudflare-workers", "members", "notes-api", "service")).toEqual(
      { hyperdrive: { id: "NOTES_API_HYPERDRIVE_ID" } },
    );
  });

  it("gives each service the local Workers runtime and the Postgres socket server as devDependencies", () => {
    const files = workersTarget(STARTER);
    const example = JSON.parse(decoder.decode(files.get("services/example/package.json"))) as {
      name: string;
      devDependencies: Record<string, string>;
    };
    expect(example.name).toBe("@acme/service-example");
    // Added beside the starter's own entries, sorted by name.
    expect(Object.entries(example.devDependencies)).toEqual([
      ["@electric-sql/pglite", "catalog:"],
      ["@electric-sql/pglite-socket", "catalog:"],
      ["@types/node", "catalog:"],
      ["vitest", "catalog:quality"],
      ["wrangler", "catalog:deploy"],
    ]);
    const notes = JSON.parse(decoder.decode(files.get("services/notes-api/package.json"))) as {
      devDependencies: Record<string, string>;
    };
    expect(notes.devDependencies).toEqual(WORKERS_DEV_DEPENDENCIES);
    // An app member is not a service: it is left alone.
    expect(decoder.decode(files.get("apps/web/package.json"))).toBe("{}");
  });

  it("gives each service the packages of the Durable Object classes the preset binds (STA-3765)", () => {
    const files = workersTarget(STARTER);
    const example = JSON.parse(decoder.decode(files.get("services/example/package.json"))) as {
      dependencies: Record<string, string>;
    };
    // The Workers entry gen writes re-exports LockObject and CacheObject from these packages' ./worker modules.
    expect(example.dependencies).toEqual(workersRuntimeDependencies());
    expect(Object.keys(example.dependencies)).toEqual(["@stackra/cache", "@stackra/locking"]);
  });

  it("keeps a dependency a service already declares, in either field", () => {
    const declared = new Map(STARTER);
    declared.set(
      "services/example/package.json",
      encoder.encode(
        JSON.stringify({
          dependencies: {
            "@electric-sql/pglite": "catalog:",
            "@stackra/cache": "catalog:stackra",
            "@stackra/locking": "workspace:*",
          },
          devDependencies: {
            "@electric-sql/pglite-socket": "catalog:",
            wrangler: "catalog:deploy",
          },
        }),
      ),
    );
    const bytes = declared.get("services/example/package.json");
    expect(workersTarget(declared).get("services/example/package.json")).toBe(bytes);
  });

  it("adds the catalog entries the starter lacks and lets workerd fetch its binary", () => {
    const text = decoder.decode(workersTarget(STARTER).get("pnpm-workspace.yaml"));
    const workspace = parse(text) as {
      catalogs: Record<string, Record<string, string>>;
      allowBuilds: Record<string, boolean>;
    };
    expect(text.startsWith("# The workspace.")).toBe(true);
    expect(workspace.catalogs["default"]).toEqual({
      zod: "4.6.7",
      // Already there: kept at the starter's version.
      "@electric-sql/pglite": "0.5.15",
      "@electric-sql/pglite-socket":
        WORKERS_DEV_CATALOGS["default"]?.["@electric-sql/pglite-socket"],
    });
    expect(workspace.catalogs["deploy"]).toEqual({
      "eas-cli": "25.3.0",
      wrangler: WORKERS_DEV_CATALOGS["deploy"]?.["wrangler"],
    });
    expect(workspace.allowBuilds).toEqual({ esbuild: true, workerd: true });
  });

  it("leaves a workspace that already has every entry and a reviewed workerd choice as it is", () => {
    const ready = new Map(STARTER);
    const source = [
      "catalogs:",
      "  default:",
      '    "@electric-sql/pglite": 0.5.15',
      '    "@electric-sql/pglite-socket": 0.2.18',
      "  deploy:",
      "    wrangler: 4.148.0",
      "allowBuilds:",
      "  workerd: false",
      "",
    ].join("\n");
    ready.set("pnpm-workspace.yaml", encoder.encode(source));
    expect(decoder.decode(workersTarget(ready).get("pnpm-workspace.yaml"))).toBe(source);
  });

  it("returns a starter with no root runway unchanged", () => {
    const files = new Map([["package.json", encoder.encode("{}")]]);
    expect(workersTarget(files)).toEqual(files);
  });
});

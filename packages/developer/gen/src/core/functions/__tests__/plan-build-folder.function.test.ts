/**
 * Stackra file contract:
 * Purpose: unit tests of `planBuildFolder` and `scanBuildFacts`, the build folder's planner and its facts scan
 *          (STA-3273): two members in the Compose proof's shape give the engine app with no package links, a
 *          `package.json` of their locked direct dependencies and a lockfile subset, the facts (both services, the
 *          database with its migrations folder resolved from gen's `migrations: { path }` form, the topic with its subscription, the cron, the secret, the
 *          migrate command, the package manager, the in-process scheduler when the code starts it), the migrator, and
 *          source maps computed from the build folder's depth; a group with no database gets no migrator; and each
 *          refusal (a bad group or package manager, no lockfile, the engine locked at another version, a
 *          subscription to an unknown topic, a name declared twice) stops the plan. The facts scan finds a
 *          subscription's topic in its own file first and through its relative import next, so two services' same-named
 *          queue bindings never cross, and two services declaring one route are refused.
 * Boundary: test only; pure, in-memory members.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0352 (gen is Runway's build step); loop 1 plan, step 10.
 */
import { describe, expect, it } from "@stackra/testing";

import {
  BUILD_LOCKFILE,
  BUILD_MANIFESTS,
  BUILD_PATCHES,
} from "#core/__tests__/fixtures/build-lockfile.fixture";
import { planBuildFolder } from "#core/functions/plan-build-folder.function";
import { scanBuildFacts } from "#core/functions/scan-build-facts.function";
import type { RuntimeMember } from "#core/types/runtime-member.type";

/** The `imports` map both members declare, as a created service does. */
const IMPORTS = { "#modules/*": ["./src/modules/*.ts"] } as const;

/** A member with the given files. */
function member(root: string, files: Record<string, string>): RuntimeMember {
  return { root, imports: IMPORTS, packages: {}, files: new Map(Object.entries(files)) };
}

/** The proof's options: the engine, group `app`, the fixture lockfile and pnpm 12.16.1. */
const OPTIONS = {
  engineVersion: "1.58.10",
  group: "app",
  lockfile: BUILD_LOCKFILE,
  packageManager: "pnpm@12.16.1",
  memberDependencies: BUILD_MANIFESTS,
  patches: BUILD_PATCHES,
  patchFiles: { "patches/kleur@4.1.5.patch": "--- a/index.js\n+++ b/index.js\n" },
};

/** The proof's two members, reduced to their resource declarations. */
const catalogue = member("services/catalogue", {
  "stackra-encore/catalogue/encore.service.ts":
    'import { Service } from "encore.dev/service";\nexport default new Service("catalogue");\n',
  "stackra-encore/catalogue/events.ts":
    'import { Topic } from "encore.dev/pubsub";\nexport const itemPublished = new Topic<{ id: string }>("item-published", {});\n',
  "stackra-encore/catalogue/cron.ts":
    'import { CronJob } from "encore.dev/cron";\nexport const job = new CronJob("publish-tick", { schedule: "* * * * *" });\n',
  "stackra-encore/catalogue/auth.ts":
    'import { secret } from "encore.dev/config";\nconst key = secret("STACKRA_AUTH_SIGNING_KEY");\n',
});
const channels = member("services/channels", {
  "stackra-encore/channels/encore.service.ts":
    'import { Service } from "encore.dev/service";\nexport default new Service("channels");\n',
  "stackra-encore/channels/database.ts":
    'import { SQLDatabase } from "encore.dev/storage/sqldb";\nexport const db = new SQLDatabase("channels", { migrations: { path: "./migrations" } });\n',
  "stackra-encore/channels/migrations/1_items.up.sql":
    "CREATE TABLE items (id TEXT PRIMARY KEY);\n",
  "stackra-encore/channels/subscriptions.ts":
    'import { Subscription } from "encore.dev/pubsub";\nexport const s = new Subscription(itemPublished, "channels-item-published", {});\n',
});

/** A member's server entry, passing its bundle to `createApp` or not (an older gen's). */
const serverEntry = (bundle: boolean) =>
  `export const app = await createApp(M, { wiring${bundle ? ', bundle: ["catalogue","channels"]' : ""} });\n`;

/** `base` with its server entry, passing its bundle or not. */
const withEntry = (base: RuntimeMember, bundle: boolean): RuntimeMember => ({
  ...base,
  files: new Map([...base.files, [".stackra/entry/server.ts", serverEntry(bundle)]]),
});

/** The text of `path` in a plan. */
function body(plan: ReturnType<typeof planBuildFolder>, path: string): string {
  const file = plan.files.find((entry) => entry.path === path);
  if (file === undefined) throw new Error(`no ${path} in the plan`);
  return file.content;
}

describe("planBuildFolder", () => {
  const plan = planBuildFolder([catalogue, channels], OPTIONS);

  it("writes the locked direct dependencies and a lockfile subset, with no links", () => {
    expect(plan.errors).toEqual([]);
    expect(JSON.parse(body(plan, "package.json")).dependencies).toEqual({
      "encore.dev": "1.58.10",
      kleur: "4.1.5",
      ms: "2.1.3",
      pg: "8.13.1",
    });
    const lockfile = body(plan, "pnpm-lock.yaml");
    expect(lockfile.startsWith('lockfileVersion: "9.0"')).toBe(true);
    expect(lockfile).toContain("pg-pool@3.7.0(pg@8.13.1):");
    expect(lockfile).toContain("integrity: sha512-test-pg-cloudflare");
    expect(lockfile).not.toContain("vitest@5.0.5:\n    resolution");
    // The overrides and the reached package's patch, for the frozen install to check.
    const workspace = body(plan, "pnpm-workspace.yaml");
    expect(workspace).toContain("ms@<2.1.3: 2.1.3");
    expect(workspace).toContain("kleur@4.1.5: patches/kleur@4.1.5.patch");
    expect(workspace).not.toContain("vitest");
    expect(body(plan, "patches/kleur@4.1.5.patch")).toContain("+++ b/index.js");
    expect(plan.files.some((file) => file.path.startsWith("node_modules/"))).toBe(false);
  });

  it("writes the facts: services, database, topic and subscription, cron, secret and migrate command", () => {
    const expected = {
      version: 1,
      group: "app",
      engine: "1.58.10",
      packageManager: "pnpm@12.16.1",
      services: ["catalogue", "channels"],
      members: [
        { member: "catalogue", service: "catalogue" },
        { member: "channels", service: "channels" },
      ],
      databases: [
        { name: "channels", service: "channels", migrations: "services/channels/migrations" },
      ],
      topics: [{ name: "item-published", subscriptions: ["channels-item-published"] }],
      crons: [{ name: "publish-tick", service: "catalogue" }],
      secrets: ["STACKRA_AUTH_SIGNING_KEY"],
      migrate: ["node", "stackra-migrate.mjs"],
    };
    expect(plan.facts).toEqual(expected);
    expect(JSON.parse(body(plan, "stackra-build.json"))).toEqual(expected);
    expect(body(plan, "stackra-migrate.mjs")).toContain("schema_migrations_history");
    expect(body(plan, "stackra-migrate.mjs")).toContain("stackra:timeout=");
    // the app role gets the migration role's rights, the system functions' EXECUTE through the system-access role
    expect(body(plan, "stackra-migrate.mjs")).toContain("async function mirrorRights(client)");
    expect(body(plan, "stackra-migrate.mjs")).toContain(
      "has_table_privilege(current_user, r.t, p)",
    );
    expect(body(plan, "services/channels/migrations/1_items.up.sql")).toContain(
      "CREATE TABLE items",
    );
  });

  it("maps each copy to its real file from the build folder's depth", () => {
    const map = /sourceMappingURL=data:application\/json;(?:charset=utf-8;)?base64,(\S+)/.exec(
      body(plan, "services/channels/database.ts"),
    )?.[1];
    expect(JSON.parse(Buffer.from(map ?? "", "base64").toString("utf8")).sources).toEqual([
      "../../../../../services/channels/stackra-encore/channels/database.ts",
    ]);
  });

  it("adds no migrator and no client when the group has no database", () => {
    const only = planBuildFolder([catalogue], OPTIONS);
    expect(only.errors).toEqual([]);
    expect(only.facts.migrate).toBeUndefined();
    expect(only.files.some((file) => file.path === "stackra-migrate.mjs")).toBe(false);
    expect(JSON.parse(body(only, "package.json")).dependencies).not.toHaveProperty("pg");
  });

  it("records the in-process scheduler when the engine files start it", () => {
    const wired = member("services/catalogue", {
      "stackra-encore/catalogue/cron.ts":
        'new CronJob("publish-tick", {});\nstartInProcessScheduler({ tick: async () => undefined });\n',
    });
    expect(planBuildFolder([wired], OPTIONS).facts.scheduler).toBe("in-process");
    expect(plan.facts.scheduler).toBeUndefined();
  });

  it("records that every member's server entry passes its bundle, and not when an older gen's does not (round 7)", () => {
    const both = planBuildFolder([withEntry(catalogue, true), withEntry(channels, true)], OPTIONS);
    expect(
      both.files.some((file) => /^src\/[^/]+\/_stackra\/entry\/server\.ts$/.test(file.path)),
    ).toBe(true);
    expect(both.facts.bundled).toBe(true);
    expect(
      planBuildFolder([withEntry(catalogue, true), withEntry(channels, false)], OPTIONS).facts
        .bundled,
    ).toBeUndefined();
    expect(plan.facts.bundled).toBeUndefined();
  });

  it("refuses a bad group, a bad package manager, no lockfile and the engine locked at another version", () => {
    expect(
      planBuildFolder([catalogue], {
        ...OPTIONS,
        group: "App",
        packageManager: "npm@10.0.0",
        lockfile: undefined,
      }).errors.map((error) => error.code),
    ).toEqual(["build_group_invalid", "build_package_manager_invalid", "build_lockfile_missing"]);
    expect(
      planBuildFolder([catalogue], { ...OPTIONS, engineVersion: "1.58.9" }).errors.map(
        (error) => error.code,
      ),
    ).toEqual(["build_engine_version_mismatch"]);
  });

  it("refuses a subscription to an unknown topic and a name declared twice", () => {
    const bad = planBuildFolder(
      [
        member("services/a", {
          "stackra-encore/a/one.ts":
            'export const t = new Topic("t", {});\nnew Subscription(missing, "s", {});\n',
          "stackra-encore/a/two.ts": 'export const u = new Topic("t", {});\n',
        }),
      ],
      {
        ...OPTIONS,
        memberDependencies: { "services/a": { "encore.dev": "1.58.10" } },
        lockfile: {
          ...BUILD_LOCKFILE,
          importers: {
            "services/a": {
              dependencies: { "encore.dev": { specifier: "1.58.10", version: "1.58.10" } },
            },
          },
        },
      },
    );
    expect(bad.errors.map((error) => error.code).toSorted()).toEqual([
      "build_name_taken",
      "build_topic_unresolved",
    ]);
  });
});

/** A service's queue file, as gen writes it: a topic and its subscription bound to the same local name. */
function queues(service: string): { path: string; content: string } {
  return {
    path: `services/${service}/queues.ts`,
    content: `export const queueDefault = new Topic<BrokerMessage>("${service}-queue-default", {});\nexport const queueDefaultSubscription = new Subscription(queueDefault, "${service}-queue-default", {});\n`,
  };
}

/** A service's route file, as gen writes it: the probe and a package route with a parameter. */
function api(service: string): { path: string; content: string } {
  return {
    path: `services/${service}/api.ts`,
    content: `export const probe = api.raw(\n  { method: "GET", path: "/healthz", expose: true, auth: false },\n);\nexport const hold = api.raw(\n  { method: "PUT", path: "/app/holds/:${service}Id/release", expose: true },\n);\n`,
  };
}

describe("scanBuildFacts", () => {
  it("keeps two services' same-named queue bindings apart and follows an imported topic", () => {
    const { facts, errors } = scanBuildFacts(
      [
        queues("billing"),
        queues("digest"),
        {
          path: "services/billing/events.ts",
          content: 'export const eventPaid = new Topic<BrokerMessage>("billing-event-paid", {});\n',
        },
        {
          path: "services/digest/subscriptions.ts",
          content:
            'import { eventPaid as paid } from "../billing/events";\nexport const s = new Subscription(paid, "digest-paid", {});\n',
        },
      ],
      "app",
      "1.58.10",
    );
    expect(errors).toEqual([]);
    expect(facts.topics).toEqual([
      { name: "billing-event-paid", subscriptions: ["digest-paid"] },
      { name: "billing-queue-default", subscriptions: ["billing-queue-default"] },
      { name: "digest-queue-default", subscriptions: ["digest-queue-default"] },
    ]);
  });

  it("refuses two services that declare one route, as the engine would at start", () => {
    const { errors } = scanBuildFacts([api("billing"), api("digest")], "app", "1.58.10");
    expect(
      scanBuildFacts(
        [
          {
            path: "services/digest/api.ts",
            content: '{ method: "GET", path: "/readyz", expose: true }',
          },
        ],
        "app",
        "1.58.10",
      ).facts.probes,
    ).toBe("digest");
    // An adopted engine name: the member key stays the folder's (R4-H1).
    expect(
      scanBuildFacts(
        [
          {
            path: "services/shop/encore.service.ts",
            content: 'export default new Service("orders");',
          },
        ],
        "app",
        "1.58.10",
      ).facts.members,
    ).toEqual([{ member: "shop", service: "orders" }]);
    expect(errors.map((error) => [error.code, error.subject])).toEqual([
      ["build_route_taken", "GET /healthz"],
      ["build_route_taken", "PUT /app/holds/:digestId/release"],
    ]);
  });
});

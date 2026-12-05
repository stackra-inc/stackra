/**
 * Stackra file contract:
 * Purpose: unit tests of `planBuildFolder` and `scanBuildFacts`, the build folder's planner and its facts scan
 *          (STA-3273): two members in the Compose proof's shape give the engine app with no package links, a
 *          `package.json` pinning the union of their exact dependencies plus the migrator's client, the facts (both
 *          services, the database with its migrations folder resolved, the topic with its subscription, the cron, the
 *          secret, the migrate command), the migrator file, and source maps computed from the build folder's depth;
 *          a group with no database gets no migrator; and each refusal (an inexact or project dependency, a conflict,
 *          the engine at another version, a bad group, a subscription to an unknown topic, a name declared twice)
 *          stops the plan.
 * Boundary: test only; pure, in-memory members.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0352 (gen is Runway's build step); loop 1 plan, step 10.
 */
import { describe, expect, it } from "@stackra/testing";

import { planBuildFolder } from "#core/functions/plan-build-folder.function";
import type { BuildMember } from "#core/types/build-member.type";

/** The `imports` map both members declare, as a created service does. */
const IMPORTS = { "#modules/*": ["./src/modules/*.ts"] } as const;

/** A member with the given files and declared dependencies. */
function member(
  root: string,
  files: Record<string, string>,
  dependencies: Record<string, string>,
): BuildMember {
  return {
    root,
    imports: IMPORTS,
    packages: {},
    files: new Map(Object.entries(files)),
    dependencies,
  };
}

/** The proof's two members, reduced to their resource declarations. */
const catalogue = member(
  "services/catalogue",
  {
    "stackra-encore/catalogue/encore.service.ts":
      'import { Service } from "encore.dev/service";\nexport default new Service("catalogue");\n',
    "stackra-encore/catalogue/events.ts":
      'import { Topic } from "encore.dev/pubsub";\nexport const itemPublished = new Topic<{ id: string }>("item-published", {});\n',
    "stackra-encore/catalogue/cron.ts":
      'import { CronJob } from "encore.dev/cron";\nexport const job = new CronJob("publish-tick", { schedule: "* * * * *" });\n',
    "stackra-encore/catalogue/auth.ts":
      'import { secret } from "encore.dev/config";\nconst key = secret("STACKRA_AUTH_SIGNING_KEY");\n',
  },
  { "encore.dev": "1.58.10", ms: "2.1.3" },
);
const channels = member(
  "services/channels",
  {
    "stackra-encore/channels/encore.service.ts":
      'import { Service } from "encore.dev/service";\nexport default new Service("channels");\n',
    "stackra-encore/channels/database.ts":
      'import { SQLDatabase } from "encore.dev/storage/sqldb";\nexport const db = new SQLDatabase("channels", { migrations: "./migrations" });\n',
    "stackra-encore/channels/migrations/1_items.up.sql":
      "CREATE TABLE items (id TEXT PRIMARY KEY);\n",
    "stackra-encore/channels/subscriptions.ts":
      'import { Subscription } from "encore.dev/pubsub";\nexport const s = new Subscription(itemPublished, "channels-item-published", {});\n',
  },
  { kleur: "4.1.5", ms: "2.1.3" },
);

/** The text of `path` in a plan. */
function body(plan: ReturnType<typeof planBuildFolder>, path: string): string {
  const file = plan.files.find((entry) => entry.path === path);
  if (file === undefined) throw new Error(`no ${path} in the plan`);
  return file.content;
}

describe("planBuildFolder", () => {
  const plan = planBuildFolder([catalogue, channels], "1.58.10", "app");

  it("pins the members' exact dependencies, the engine and the migrator's client, with no links", () => {
    expect(plan.errors).toEqual([]);
    expect(JSON.parse(body(plan, "package.json")).dependencies).toEqual({
      "encore.dev": "1.58.10",
      kleur: "4.1.5",
      ms: "2.1.3",
      pg: "8.13.1",
    });
    expect(plan.files.some((file) => file.path.startsWith("node_modules/"))).toBe(false);
  });

  it("writes the facts: services, database, topic and subscription, cron, secret and migrate command", () => {
    const expected = {
      version: 1,
      group: "app",
      engine: "1.58.10",
      services: ["catalogue", "channels"],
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
    expect(body(plan, "stackra-migrate.mjs")).toContain("stackra_schema_migrations");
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
    const only = planBuildFolder([catalogue], "1.58.10", "app");
    expect(only.errors).toEqual([]);
    expect(only.facts.migrate).toBeUndefined();
    expect(only.files.some((file) => file.path === "stackra-migrate.mjs")).toBe(false);
    expect(JSON.parse(body(only, "package.json")).dependencies).not.toHaveProperty("pg");
  });

  it("refuses inexact, project and conflicting dependencies, the engine at another version and a bad group", () => {
    const bad = planBuildFolder(
      [
        member("services/a", {}, { ms: "^2.1.0", "@acme/kit": "workspace:*", kleur: "4.1.5" }),
        member("services/b", {}, { kleur: "4.1.4", "encore.dev": "1.58.9" }),
      ],
      "1.58.10",
      "App",
    );
    expect(bad.errors.map((error) => error.code)).toEqual([
      "build_group_invalid",
      "build_dependency_inexact",
      "build_workspace_package",
      "build_dependency_conflict",
      "build_engine_version_mismatch",
    ]);
  });

  it("refuses a subscription to an unknown topic and a name declared twice", () => {
    const bad = planBuildFolder(
      [
        member(
          "services/a",
          {
            "stackra-encore/a/one.ts":
              'export const t = new Topic("t", {});\nnew Subscription(missing, "s", {});\n',
            "stackra-encore/a/two.ts": 'export const u = new Topic("t", {});\n',
          },
          { "encore.dev": "1.58.10" },
        ),
      ],
      "1.58.10",
      "app",
    );
    expect(bad.errors.map((error) => error.code).toSorted()).toEqual([
      "build_name_taken",
      "build_topic_unresolved",
    ]);
  });
});

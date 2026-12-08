/**
 * Stackra file contract:
 * Purpose: unit tests of `runtimePlan` over the runway's `resources` and `workloads` (ADR 0493): a Postgres resource
 *          plans the size's class per environment (small, the smallest Graviton single-AZ, where unsized) with its
 *          consumers; a Postgres resource carries the approved extensions its member consumers name for that
 *          environment, once and sorted, and preloads pg_stat_statements; queue, topic, cache and bucket resources plan
 *          like member ones; a workload plans its task size,
 *          count and exposure; a member using an unknown resource is refused; the monthly estimate is itemised, a dev
 *          plan over its default $150 cap is refused naming the items, and production with no cap only carries the
 *          estimate; a `service_principal` resource plans nothing, even one a member uses (STA-3586).
 * Boundary: test only; parsed runway objects in, plain data out.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0493 (decisions 1 to 3); spec sta-1640; ADR 0160 (note of
 *                     2026-11-03).
 */
import { describe, expect, it } from "@stackra/testing";
import { parseRunway, RunwayInvalidError } from "@stackra/runway";

import { runtimePlan } from "#core/functions/runtime-plan.function";

const DIGEST = `ghcr.io/zitadel/zitadel@sha256:${"b".repeat(64)}`;

/** A root runway with resources and a workload, and `extra` merged into its top. */
function rootWith(extra: Record<string, unknown> = {}) {
  return parseRunway("root", {
    version: 3,
    project: "academy",
    environments: { dev: {}, staging: {}, production: {} },
    resources: {
      "main-db": { kind: "postgres", size: { production: "large" } },
      jobs: { kind: "queue" },
      events: { kind: "topic" },
      sessions: { kind: "cache", size: { staging: "medium" } },
      uploads: { kind: "bucket" },
    },
    workloads: {
      zitadel: {
        image: DIGEST,
        port: 8080,
        health: "/debug/healthz",
        expose: "public",
        uses: ["main-db"],
        secrets: ["ZITADEL_MASTERKEY"],
        scale: { production: { min: 2, max: 4 } },
        reason: "Residency: KSA in-country",
      },
    },
    ...extra,
  });
}

const IDENTITY = parseRunway("service", { version: 3, uses: ["main-db"], environments: {} });

/** A member using main-db whose staging database names `extensions`. */
function member(extensions: string[]) {
  return parseRunway("service", {
    version: 3,
    uses: ["main-db"],
    environments: { staging: { database: { extensions } } },
  });
}

describe("runtimePlan resources and workloads", () => {
  // @covers sta-1640:FR-005
  // @covers sta-1640:FR-007
  it("plans a Postgres resource per environment with its consumers, small where unsized", () => {
    const dev = runtimePlan(rootWith(), { identity: IDENTITY }, "dev");
    const production = runtimePlan(rootWith(), { identity: IDENTITY }, "production");

    expect(dev.databases).toEqual([
      {
        key: "resources.main-db",
        resource: "main-db",
        name: "academy-dev-main-db",
        engine: "rds",
        version: "18",
        instanceClass: "db.t4g.micro",
        multiAz: false,
        storageGb: 20,
        backupDays: 14,
        consumers: ["identity", "zitadel"],
        extensions: [],
        preloadLibraries: [],
        tags: { env: "dev", service: "main-db" },
      },
    ]);
    expect(production.databases[0]).toMatchObject({ instanceClass: "db.r7g.large", multiAz: true });
  });

  it("carries the extensions the member consumers name, once and sorted, and preloads what needs it", () => {
    const services = {
      identity: member(["pg_trgm", "pg_stat_statements"]),
      search: member(["vector", "pg_trgm"]),
    };

    expect(runtimePlan(rootWith(), services, "staging").databases[0]).toMatchObject({
      extensions: ["pg_stat_statements", "pg_trgm", "vector"],
      preloadLibraries: ["pg_stat_statements"],
    });
    expect(runtimePlan(rootWith(), services, "dev").databases[0]).toMatchObject({
      extensions: [],
      preloadLibraries: [],
    });
  });

  // @covers sta-1640:FR-001
  it("plans queue, topic, cache and bucket resources like member ones", () => {
    const plan = runtimePlan(rootWith(), {}, "staging");

    expect(plan.queues.map((queue) => [queue.key, queue.topic])).toEqual([
      ["resources.events", true],
      ["resources.jobs", false],
    ]);
    expect(plan.caches).toEqual([
      {
        key: "resources.sessions",
        name: "academy-staging-sessions",
        nodeType: "cache.t4g.medium",
        replicas: 0,
        tags: { env: "staging", service: "sessions" },
      },
    ]);
    expect(plan.buckets.map((bucket) => bucket.key)).toEqual(["resources.uploads"]);
  });

  // STA-3586: a service principal is a ZITADEL identity Runway provisions, never an AWS queue, cache or bucket.
  it("plans nothing for a service principal, even one a member uses", () => {
    const root = rootWith({
      resources: {
        jobs: { kind: "queue" },
        "pay-payments": {
          kind: "service_principal",
          key: "pay.payments",
          id: "svc_01JA0000000000000000000017",
          caller: "payments",
        },
      },
      workloads: {},
    });
    const receiver = parseRunway("service", {
      version: 3,
      uses: ["pay-payments"],
      environments: {},
    });
    const plan = runtimePlan(root, { identity: receiver }, "staging");

    expect(plan.queues.map((queue) => queue.key)).toEqual(["resources.jobs"]);
    expect([plan.databases, plan.caches, plan.buckets]).toEqual([[], [], []]);
  });

  // STA-3616 (ADR 0544): a `figentra-data` database is Runway's `runway data` to provision, never an RDS or Aurora server.
  it("plans nothing for a figentra-data Postgres resource, even one a member and a workload use", () => {
    const root = rootWith({
      resources: {
        jobs: { kind: "queue" },
        "pay-db": { kind: "postgres", engine: "figentra-data", data: { cluster: "eu-main" } },
      },
      workloads: {
        zitadel: {
          image: DIGEST,
          port: 8080,
          expose: "internal",
          uses: ["pay-db"],
          reason: "Residency: KSA in-country",
        },
      },
    });
    const receiver = parseRunway("service", { version: 3, uses: ["pay-db"], environments: {} });
    const plan = runtimePlan(root, { identity: receiver }, "production");

    expect(plan.databases).toEqual([]);
    expect(plan.queues.map((queue) => queue.key)).toEqual(["resources.jobs"]);
    expect(plan.cost.items.map((item) => item.key)).not.toContain("resources.pay-db");
  });

  it("still plans an rds or aurora Postgres resource beside a figentra-data one", () => {
    const root = rootWith({
      resources: {
        "pay-db": { kind: "postgres", engine: "figentra-data", data: { cluster: "eu-main" } },
        "main-db": { kind: "postgres", engine: "aurora" },
      },
      workloads: {},
    });
    const plan = runtimePlan(root, {}, "dev");

    expect(plan.databases.map((database) => [database.resource, database.engine])).toEqual([
      ["main-db", "aurora"],
    ]);
  });

  it("refuses an alias of a variable a figentra-data database publishes", () => {
    const root = rootWith({
      resources: {
        "pay-db": { kind: "postgres", engine: "figentra-data", data: { cluster: "eu-main" } },
      },
      workloads: {
        zitadel: {
          image: DIGEST,
          port: 8080,
          expose: "internal",
          uses: ["pay-db"],
          aliases: { PAY_DATABASE_URL: "PAY_DB_URL" },
          reason: "Residency: KSA in-country",
        },
      },
    });

    expect(() => runtimePlan(root, {}, "dev")).toThrow(
      /PAY_DB_URL is not a variable of a Postgres/,
    );
  });

  // @covers sta-1640:FR-009
  it("plans a workload's task size, count and exposure", () => {
    const [dev] = runtimePlan(rootWith(), {}, "dev").workloads;
    const [production] = runtimePlan(rootWith(), {}, "production").workloads;

    expect(dev).toMatchObject({
      key: "workloads.zitadel",
      name: "academy-dev-zitadel",
      image: DIGEST,
      public: true,
      cpu: 256,
      memoryMb: 512,
      scale: { min: 1, max: 1 },
      uses: ["main-db"],
      secrets: ["ZITADEL_MASTERKEY"],
    });
    expect(production?.scale).toEqual({ min: 2, max: 4 });
  });

  // @covers sta-1640:FR-003
  it("refuses a member that uses a resource the runway does not declare", () => {
    const stray = parseRunway("service", { version: 3, uses: ["ledger-db"], environments: {} });

    expect(() => runtimePlan(rootWith(), { identity: stray }, "dev")).toThrow(RunwayInvalidError);
  });

  // @covers sta-1640:FR-006
  it("itemises the estimate, refuses a dev plan over its $150 cap, and only carries production's", () => {
    const dev = runtimePlan(rootWith(), {}, "dev");
    expect(dev.cost).toEqual({
      items: [
        { key: "resources.sessions", monthlyUsd: 12 },
        { key: "resources.main-db", monthlyUsd: 45 },
        { key: "workloads.zitadel", monthlyUsd: 30 },
      ],
      monthlyUsd: 87,
      limit: 150,
    });

    const costly = rootWith({
      resources: { "main-db": { kind: "postgres", size: { dev: "large" } } },
    });
    expect(() => runtimePlan(costly, {}, "dev")).toThrow(/environments\.dev\.limits\.monthly/);
    expect(() => runtimePlan(costly, {}, "dev")).toThrow(/resources\.main-db \$450/);

    const production = runtimePlan(rootWith(), {}, "production");
    expect(production.cost.limit).toBeUndefined();
    expect(production.cost.monthlyUsd).toBe(12 + 450 + (10 * 2 + 20));
  });

  // @covers sta-1640:FR-006
  it("takes the runway's own cap over the default", () => {
    const capped = rootWith({ environments: { dev: { limits: { monthly: 50 } } } });

    expect(() => runtimePlan(capped, {}, "dev")).toThrow(/over its \$50 cap/);
  });

  // @covers sta-1662
  it("prices a GPU tool at its hourly rate over 730 hours and refuses a dev plan over its $150 cap", () => {
    const tools = {
      environments: ["dev"],
      extracts: { gcc: "gcc" },
      network: { gcc: { vpcId: "vpc-1", subnetIds: ["subnet-a"], securityGroupIds: ["sg-1"] } },
    };
    const root = parseRunway("root", {
      version: 3,
      project: "acme",
      regions: { gcc: { cloud: "aws", location: "me-central-1" } },
      providers: { tools },
      environments: { dev: { regions: ["gcc"], limits: { monthly: 10_000 } } },
    });

    const plan = runtimePlan(root, {}, "dev");
    const embed = plan.cost.items.find((item) => item.key === "tools.retrieval-embed");
    expect(embed?.monthlyUsd).toBe(715.4); // 0.98 x 730 x 1 replica

    const capped = parseRunway("root", {
      version: 3,
      project: "acme",
      regions: { gcc: { cloud: "aws", location: "me-central-1" } },
      providers: { tools },
      environments: { dev: { regions: ["gcc"] } },
    });
    expect(() => runtimePlan(capped, {}, "dev")).toThrow(
      /over its \$150 cap: .*tools\.retrieval-embed/,
    );
  });
});

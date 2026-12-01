/**
 * Stackra file contract:
 * Purpose: unit tests of `encoreResourcesOf`: a service records each Encore resource gen writes for it (service,
 *          database, event and queue topics, queue and listener subscriptions, CronJobs, buckets) with its derived
 *          name and class; a name adopted in `defineService({ encore })` replaces the derived one and is marked
 *          `adopted`; the `encore` cache driver's cluster and keyspaces and each secret read from the `encore` store
 *          are resources too (STA-2935), adopted the same way; an adopted cluster without the `encore` cache driver,
 *          a keyspace pattern without exactly one `:key`, an adopted name for an unknown subject, a name Encore refuses, a malformed path root or map, an
 *          `encore` value not written inline and two resources on one name are refused; a package or an app gets no section.
 * Boundary: test only; runs on the IR fixtures and the manifests built from them.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0294 (decisions 20 and 22); STA-2933; STA-2935.
 */
import type { EncoreNames } from "@stackra/contracts";
import { describe, expect, it } from "@stackra/testing";

import { buildManifest } from "#core/functions/build-manifest.function";
import { encoreResourcesOf } from "#core/functions/encore-resources-of.function";
import type { DeclaredClass } from "#core/types/declared-class.type";
import type { MemberIR } from "#core/types/member-ir.type";
import { BILLING_IR } from "#core/__tests__/fixtures/billing-ir.fixture";
import { PRODUCER_IR } from "#core/__tests__/fixtures/cross-app-ir.fixture";
import { LOYALTY_KIT_IR } from "#core/__tests__/fixtures/loyalty-kit-ir.fixture";
import { WEB_APP_IR } from "#core/__tests__/fixtures/web-app-ir.fixture";

/** A bucket of the billing service. */
const STATEMENTS: DeclaredClass = {
  name: "StatementFilesBucket",
  kind: "bucket",
  module: "billing",
  file: "src/modules/billing/models/statement-files.bucket.ts",
  importPath: "#modules/billing/models/statement-files.bucket",
  options: {},
  deps: [],
  facets: [],
  methods: [],
  refusals: [],
  statics: {},
  traits: [],
};

/** The section and refusals of `ir`, over the manifest built from it. */
function resourcesOf(ir: MemberIR): ReturnType<typeof encoreResourcesOf> {
  return encoreResourcesOf(ir, buildManifest(ir).manifest);
}

describe("encoreResourcesOf", () => {
  it("records every resource of a service with its derived name", () => {
    const { section, errors } = resourcesOf({
      ...BILLING_IR,
      classes: [...BILLING_IR.classes, STATEMENTS],
    });
    expect(errors).toEqual([]);
    expect(section?.paths).toBeUndefined();
    expect(section?.resources).toEqual([
      { kind: "service", subject: "service", name: "billing" },
      { kind: "database", subject: "database", name: "billing" },
      {
        kind: "topic",
        subject: "billing.invoice.issued.v2",
        name: "billing-event-billing-invoice-issued-v2",
        class: "InvoiceIssued",
      },
      {
        kind: "topic",
        subject: "queue.default",
        name: "billing-queue-default",
        class: "SendRemindersAction",
      },
      {
        kind: "subscription",
        subject: "queue.default",
        name: "billing-queue-default",
        class: "SendRemindersAction",
      },
      {
        kind: "cron",
        subject: "billing.invoice.send_reminders@1",
        name: "billing-invoice-send-reminders-1",
        class: "SendRemindersAction",
      },
      { kind: "cron", subject: "scheduler-schedules", name: "scheduler-schedules" },
      {
        kind: "bucket",
        subject: "billing.statement_files",
        name: "billing-billing-statement-files",
        class: "StatementFilesBucket",
      },
    ]);
  });

  it("adopts the names an existing Encore app uses, and the root of its paths", () => {
    const { section, errors } = resourcesOf({
      ...BILLING_IR,
      encore: {
        service: "finance",
        database: "finance",
        paths: { prefix: "/finance" },
        topics: { "billing.invoice.issued.v2": "invoice-issued", "queue.default": "finance-jobs" },
        subscriptions: { "queue.default": "finance-jobs-worker" },
        crons: { "billing.invoice.send_reminders@1": "finance-reminders" },
      },
    });
    expect(errors).toEqual([]);
    expect(section?.paths).toEqual({ prefix: "/finance" });
    expect(
      section?.resources.map((row) => [row.kind, row.subject, row.name, row.adopted ?? false]),
    ).toEqual([
      ["service", "service", "finance", true],
      ["database", "database", "finance", true],
      ["topic", "billing.invoice.issued.v2", "invoice-issued", true],
      ["topic", "queue.default", "finance-jobs", true],
      ["subscription", "queue.default", "finance-jobs-worker", true],
      ["cron", "billing.invoice.send_reminders@1", "finance-reminders", true],
      ["cron", "scheduler-schedules", "scheduler-schedules", false],
    ]);
  });

  it("refuses an adopted name for a subject the service has no resource of", () => {
    const { errors } = resourcesOf({
      ...BILLING_IR,
      encore: {
        topics: { "billing.invoice.isued.v2": "invoice-issued" },
        keyspaces: { "billing.sessions": "sessions/:id" },
      },
    });
    expect(errors.map((error) => [error.code, error.subject])).toEqual([
      ["encore_name_unknown", "encore.topics.billing.invoice.isued.v2"],
      ["encore_name_unknown", "encore.keyspaces.billing.sessions"],
    ]);
    expect(errors[0]?.fix).toContain("`billing.invoice.issued.v2`");
  });

  it("refuses a name Encore would refuse, a malformed path root and a map that is not one", () => {
    const { errors } = resourcesOf({
      ...BILLING_IR,
      encore: {
        database: "Finance DB",
        paths: { prefix: "/finance/" },
        crons: { "billing.invoice.send_reminders@1": "finance_reminders" },
        subscriptions: "finance" as unknown as Readonly<Record<string, string>>,
      },
    });
    expect(errors.map((error) => [error.code, error.subject])).toEqual([
      ["encore_name_invalid", "encore.subscriptions"],
      ["encore_name_invalid", "database database"],
      ["encore_name_invalid", "cron billing.invoice.send_reminders@1"],
      ["encore_name_invalid", "encore.paths.prefix"],
    ]);
  });

  it("refuses an `encore` value not written inline, never falling back to derived names", () => {
    const { section, errors } = resourcesOf({ ...BILLING_IR, encoreNotInline: "NAMES" });
    expect(errors.map((error) => [error.code, error.subject, error.message])).toEqual([
      [
        "encore_name_invalid",
        "encore",
        "`encore` must be written inline as static data, but it is `NAMES`",
      ],
    ]);
    expect(section?.resources.some((resource) => resource.adopted === true)).toBe(false);
  });

  it("refuses a `defineService` argument that is not static data, never reading it as `{}`", () => {
    const { section, errors } = resourcesOf({
      ...BILLING_IR,
      serviceDefinitionNotStatic:
        "not static data at offset 3: a shorthand or method property `encore`",
    });
    expect(errors.map((error) => [error.code, error.subject, error.message])).toEqual([
      [
        "encore_name_invalid",
        "defineService",
        "the defineService argument must be static data: not static data at offset 3: a shorthand or method property `encore`",
      ],
    ]);
    expect(section?.resources.some((resource) => resource.adopted === true)).toBe(false);
  });

  it("refuses two resources of one kind on one name", () => {
    const { errors } = resourcesOf({
      ...BILLING_IR,
      encore: { crons: { "billing.invoice.send_reminders@1": "scheduler-schedules" } },
    });
    expect(errors.map((error) => [error.code, error.subject])).toEqual([
      ["encore_name_collision", "cron scheduler-schedules"],
    ]);
  });

  it("records the encore cache driver's cluster and keyspaces and the encore store's secrets, adopted or derived", () => {
    const { section, errors } = resourcesOf({
      ...PRODUCER_IR,
      runwayConfig: {
        production: { cache: { driver: "encore" }, "config.secrets": { store: "encore" } },
      },
      encore: {
        cluster: { name: "academorix-strict", evictionPolicy: "noeviction" },
        keyspaces: { "cache.sets": "pay/sets/:key" },
        secrets: { PAY_EVENTS_SIGNING_KEY: "PayEventsSigningKey" },
      },
    });
    expect(errors).toEqual([]);
    expect(
      section?.resources
        .filter((row) => ["cluster", "keyspace", "secret"].includes(row.kind))
        .map((row) => [row.kind, row.subject, row.name, row.adopted ?? false]),
    ).toEqual([
      ["cluster", "cache", "academorix-strict", true],
      ["keyspace", "cache.entries", "pay/cache-entries/:key", false],
      ["keyspace", "cache.sets", "pay/sets/:key", true],
      ["secret", "PAY_EVENTS_SIGNING_KEY", "PayEventsSigningKey", true],
      ["secret", "STACKRA_EVENTS_SIGNING_KEY", "STACKRA_EVENTS_SIGNING_KEY", false],
    ]);
    // The adopted policy is locked on the row beside the name.
    expect(section?.resources.find((row) => row.kind === "cluster")?.evictionPolicy).toBe(
      "noeviction",
    );
  });

  it("locks allkeys-lru on a derived cluster and records a cluster the app declares elsewhere", () => {
    const encoreCache = { production: { cache: { driver: "encore" } } };
    const derived = resourcesOf({ ...PRODUCER_IR, runwayConfig: encoreCache });
    expect(derived.section?.resources.find((row) => row.kind === "cluster")).toEqual({
      kind: "cluster",
      subject: "cache",
      name: "pay-cache",
      evictionPolicy: "allkeys-lru",
    });
    const shared = resourcesOf({
      ...PRODUCER_IR,
      runwayConfig: encoreCache,
      encore: { cluster: { name: "academorix", declared: "elsewhere" } },
    });
    expect(shared.errors).toEqual([]);
    expect(shared.section?.resources.find((row) => row.kind === "cluster")).toEqual({
      kind: "cluster",
      subject: "cache",
      name: "academorix",
      adopted: true,
      declared: "elsewhere",
    });
  });

  it("refuses an adopted cluster that states no eviction policy, a policy Redis lacks, or a bare name", () => {
    const encoreCache = { production: { cache: { driver: "encore" } } };
    const refused = (cluster: unknown) =>
      resourcesOf({
        ...PRODUCER_IR,
        runwayConfig: encoreCache,
        encore: { cluster } as unknown as EncoreNames,
      }).errors.map((error) => [error.code, error.subject]);
    expect(refused({ name: "academorix" })).toEqual([
      ["encore_name_invalid", "encore.cluster.evictionPolicy"],
    ]);
    expect(refused({ name: "academorix", evictionPolicy: "evict-all" })).toEqual([
      ["encore_name_invalid", "encore.cluster.evictionPolicy"],
    ]);
    expect(
      refused({ name: "academorix", declared: "elsewhere", evictionPolicy: "noeviction" }),
    ).toEqual([["encore_name_invalid", "encore.cluster.evictionPolicy"]]);
    expect(refused({ name: "academorix", declared: "here" })).toEqual([
      ["encore_name_invalid", "encore.cluster.declared"],
    ]);
    expect(refused("academorix")).toEqual([["encore_name_invalid", "encore.cluster"]]);
    const [missing] = resourcesOf({
      ...PRODUCER_IR,
      runwayConfig: encoreCache,
      encore: { cluster: { name: "academorix" } } as unknown as EncoreNames,
    }).errors;
    expect(missing?.message).toContain("would re-declare it as `allkeys-lru`");
    expect(missing?.fix).toContain('declared: "elsewhere"');
  });

  it("has no cluster, keyspace or secret without the encore cache driver and store, and refuses adopting one", () => {
    const { section, errors } = resourcesOf({
      ...PRODUCER_IR,
      encore: {
        cluster: { name: "academorix", evictionPolicy: "allkeys-lru" },
        secrets: { PAY_EVENTS_SIGNING_KEY: "PayEventsSigningKey" },
      },
    });
    expect(
      section?.resources.some((row) => ["cluster", "keyspace", "secret"].includes(row.kind)),
    ).toBe(false);
    expect(errors.map((error) => [error.code, error.subject])).toEqual([
      ["encore_name_unknown", "encore.cluster"],
      ["encore_name_unknown", "encore.secrets.PAY_EVENTS_SIGNING_KEY"],
    ]);
    expect(errors[0]?.fix).toContain("config.cache.driver: encore");
  });

  it("refuses a keyspace pattern without exactly one :key, and a secret name Encore refuses", () => {
    const { errors } = resourcesOf({
      ...PRODUCER_IR,
      runwayConfig: {
        production: { cache: { driver: "encore" }, "config.secrets": { store: "encore" } },
      },
      encore: {
        keyspaces: { "cache.entries": "pay/:id", "cache.sets": "pay/:key/:key" },
        secrets: { PAY_EVENTS_SIGNING_KEY: "pay-signing-key" },
      },
    });
    expect(errors.map((error) => [error.code, error.subject])).toEqual([
      ["encore_name_invalid", "keyspace cache.entries"],
      ["encore_name_invalid", "keyspace cache.sets"],
      ["encore_name_invalid", "secret PAY_EVENTS_SIGNING_KEY"],
    ]);
  });

  it("writes no section for a package or an app", () => {
    expect(resourcesOf(LOYALTY_KIT_IR)).toEqual({ errors: [] });
    expect(resourcesOf(WEB_APP_IR)).toEqual({ errors: [] });
  });
});

/**
 * Stackra file contract:
 * Purpose: unit tests of `mergeWorkerBuildFacts`: two services merge into one bundle (the app's name as `member`, the
 *          bundle entry as `main`, one shared database and lock binding, the union of queues with the consumer kept,
 *          crons, classes, buckets, namespaces and secrets, one row per service with its mount, consumed queues, crons,
 *          migrations and classes) that `WORKER_BUNDLE_FACTS_SCHEMA` accepts; and every conflict of one merge is reported
 *          together: no service, a key that is no host label, a shared mount, two database bindings, one binding for
 *          two classes, one queue consumed twice, one queue carried two ways, one binding for two queues, and version
 *          proofs that disagree.
 * Boundary: test only; pure.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0542 (amendment of 2026-12-08).
 */
import { describe, expect, it } from "@stackra/testing";

import { WORKER_BUNDLE_FACTS_SCHEMA } from "#core/constants/worker-bundle-facts-schema.constant";
import { RunwayInvalidError } from "#core/errors/runway-invalid.error";
import { mergeWorkerBuildFacts } from "#core/functions/merge-worker-build-facts.function";
import type { WorkerBuildFacts } from "#core/types/worker-build-facts.type";

import { BILLING_FACTS, BUNDLE, ORDERS_FACTS } from "./fixtures/worker-bundle.fixture";

/** The refusal `work` throws, or a failure when it throws none. */
function refusal(work: () => unknown): RunwayInvalidError {
  try {
    work();
  } catch (error) {
    if (error instanceof RunwayInvalidError) return error;
    throw error;
  }
  throw new Error("expected a RunwayInvalidError");
}

describe("mergeWorkerBuildFacts", () => {
  it("merges the services into one bundle the bundle schema accepts", () => {
    expect(WORKER_BUNDLE_FACTS_SCHEMA.parse(BUNDLE)).toEqual(BUNDLE);
    expect(BUNDLE.member).toBe("shop-42");
    expect(BUNDLE.main).toBe(".stackra/bundle/worker.ts");
    expect(BUNDLE.database).toEqual({ binding: "HYPERDRIVE", migrations: ".stackra/migrations" });
    expect(BUNDLE.queues).toEqual([
      { name: "events", binding: "QUEUE_EVENTS", consume: true, carries: "events" },
      { name: "orders-jobs", binding: "QUEUE_ORDERS_JOBS", consume: true, carries: "jobs" },
    ]);
    expect(BUNDLE.crons.map((row) => row.cron)).toEqual(["* * * * *", "0 3 * * *", "* * * * *"]);
    expect(BUNDLE.durableObjects.map((row) => row.binding)).toEqual(["LOCKS", "REALTIME_ROOMS"]);
    expect(BUNDLE.buckets).toEqual([{ binding: "FILES" }]);
    expect(BUNDLE.kv).toEqual([{ binding: "CACHE" }]);
    expect(BUNDLE.secrets).toEqual(["BILLING_WEBHOOK_KEY", "ORDERS_SIGNING_KEY"]);
    expect(BUNDLE.members).toEqual([
      {
        member: "billing",
        folder: "services/billing",
        mount: "/pay",
        consumes: ["events"],
        crons: ["* * * * *", "0 3 * * *"],
        migrations: ".stackra/migrations",
        classes: ["LockObject", "RealtimeRoomObject"],
        probes: { health: "/healthz", ready: "/readyz" },
      },
      {
        member: "orders",
        folder: "services/orders",
        mount: "/orders",
        consumes: ["orders-jobs"],
        crons: ["* * * * *"],
        migrations: ".stackra/migrations",
        classes: ["LockObject"],
        probes: { health: "/healthz", ready: "/readyz" },
      },
    ]);
  });

  it("refuses an empty bundle", () => {
    expect(refusal(() => mergeWorkerBuildFacts("shop", [])).issues[0]?.message).toContain(
      "List a service",
    );
  });

  it("reports every conflict of one merge together", () => {
    const clash: WorkerBuildFacts = {
      ...BILLING_FACTS,
      member: "ledger",
      database: { binding: "LEDGER_DB", migrations: ".stackra/migrations" },
      queues: [
        { name: "events", binding: "QUEUE_EVENTS", consume: true, carries: "events" },
        { name: "orders-jobs", binding: "QUEUE_JOBS", consume: false, carries: "events" },
        { name: "audit", binding: "QUEUE_ORDERS_JOBS", consume: false, carries: "jobs" },
      ],
      durableObjects: [{ binding: "LOCKS", className: "OtherLock", from: "@acme/locks" }],
      versionProof: { binding: "OTHER_VERSION", header: "x-version", route: "/-/v" },
    };
    const { issues } = refusal(() =>
      mergeWorkerBuildFacts("shop", [
        { member: "orders", folder: "services/orders", facts: ORDERS_FACTS },
        { member: "billing", folder: "services/billing", mount: "/orders", facts: BILLING_FACTS },
        { member: "ledger_x", folder: "services/ledger", mount: "/pay", facts: clash },
      ]),
    );
    const messages = issues.map((issue) => issue.message).join("\n");
    expect(messages).toContain("billing and orders are both mounted at /orders");
    expect(messages).toContain("ledger_x is not a host label");
    expect(messages).toContain("version proof");
    expect(messages).toContain("a bundle binds one database");
    expect(messages).toContain("both consume the queue events");
    expect(messages).toContain("the queue orders-jobs, bound or carried differently");
    expect(messages).toContain("binds QUEUE_ORDERS_JOBS to the queue audit");
    expect(messages).toContain("one binding runs one class");
  });
});

/**
 * Stackra file contract:
 * Purpose: the gen template guard of STA-3951: every consumer gen emits continues its producer's trace. Each Encore
 *          queue subscription and each relay or typed event subscription runs through `handlers.run` with the delivered
 *          message as `consume` (the server app's `continueTrace` with the message's carrier: a consumer span linked to
 *          the producer's, under the producer's correlation id); each Encore CronJob runs with `firing` (a fresh `run_`
 *          id and the firing's root span); and the Workers entry hands every queue batch only to the runtime consumers
 *          that continue each message's trace (`consumeJobBatch`, `consumeEventBatch`) and every Cron Trigger to
 *          `dispatchScheduled` inside `createWorkerService`'s `scheduled` (which runs `runCronFiring`). A new emitted
 *          consumer that starts a fresh trace fails here.
 * Boundary: test only; reads the emitters' output for the shared fixtures, so no file is written. The Workers entry's
 *           queue and cron discovery is stubbed as `emit-worker-entry.function.test.ts` stubs it.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0147 (amendment of 2026-12-09 (b): trace context across every async
 *                     hop); ADR 0091 and 0124 (the generated Encore app); ADR 0542; STA-3951.
 */
import type { StackraManifest } from "@stackra/contracts";
import { describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { BILLING_IR } from "#core/__tests__/fixtures/billing-ir.fixture";
import { COMMERCE_IR } from "#core/__tests__/fixtures/commerce-ir.fixture";
import { WORKER_NOTES_IR } from "#core/__tests__/fixtures/worker-notes-ir.fixture";
import { buildManifest } from "#core/functions/build-manifest.function";
import { emitEncoreCronJobs } from "#core/functions/emit-encore-cron-jobs.function";
import { emitEncoreEvents } from "#core/functions/emit-encore-events.function";
import { emitEncoreQueues } from "#core/functions/emit-encore-queues.function";
import { emitWorkerEntry } from "#core/functions/emit-worker-entry.function";
import type { DeclaredClass } from "#core/types/declared-class.type";
import type { MemberIR } from "#core/types/member-ir.type";

vi.mock("#core/functions/worker-queues-of.function", async () => {
  const fixture = await import("#core/__tests__/fixtures/worker-notes-ir.fixture");
  return { workerQueuesOf: () => fixture.WORKER_NOTES_QUEUES };
});
vi.mock("#core/functions/worker-event-owners-of.function", () => ({
  workerEventOwnersOf: vi.fn(() => new Map([["notes-note-created-v1", "tasks"]])),
}));
vi.mock("#core/functions/worker-crons-of.function", async () => {
  const fixture = await import("#core/__tests__/fixtures/worker-notes-ir.fixture");
  return { workerCronsOf: vi.fn(() => fixture.WORKER_NOTES_CRONS) };
});

/** A relay listener, so the service gets a relay subscription per integration topic. */
const RELAY: DeclaredClass = {
  name: "FanOutOnEventListener",
  kind: "listener",
  module: "orders",
  file: "src/modules/orders/listeners/fan-out-on-event.listener.ts",
  importPath: "#modules/orders/listeners/fan-out-on-event.listener",
  options: {},
  deps: [],
  facets: [],
  methods: ["handle"],
  handle: { relay: true },
  refusals: [],
  statics: {},
  traits: [],
};

/** Each `new Subscription(...)` statement of `content`, up to its closing `});`. */
function subscriptionsOf(content: string): string[] {
  return content
    .split("new Subscription(")
    .slice(1)
    .map((rest) => rest.slice(0, rest.indexOf("\n});")));
}

describe("every emitted consumer continues its producer's trace", () => {
  it("runs each Encore queue subscription with the delivered message as `consume`", () => {
    const content = emitEncoreQueues(BILLING_IR, buildManifest(BILLING_IR).manifest)?.content ?? "";
    const subscriptions = subscriptionsOf(content);
    expect(subscriptions.length).toBeGreaterThan(0);
    for (const subscription of subscriptions)
      expect(subscription).toMatch(
        /app\.handlers\.run\([\s\S]*\{ consume: \{ destination: "queue\.[\w.-]+", message \} \}/,
      );
  });

  it("routes each Encore event subscription through the one receive that passes `consume`", () => {
    const ir: MemberIR = { ...COMMERCE_IR, classes: [...COMMERCE_IR.classes, RELAY] };
    const files = emitEncoreEvents(ir, buildManifest(ir).manifest).filter((file) =>
      file.content.includes("new Subscription("),
    );
    expect(files.length).toBeGreaterThan(0);
    for (const file of files) {
      expect(file.content).toContain("{ consume: { destination: topic, message } },");
      const subscriptions = subscriptionsOf(file.content);
      expect(subscriptions.length).toBeGreaterThan(0);
      for (const subscription of subscriptions)
        expect(subscription).toMatch(
          /handler: \(message\) => receive\(message, "[\w-]+", "[\w.]+"\),/,
        );
    }
  });

  it("runs each Encore CronJob as a firing", () => {
    const content =
      emitEncoreCronJobs(BILLING_IR, buildManifest(BILLING_IR).manifest)?.content ?? "";
    const runs = content.split("app.handlers.run(").slice(1);
    expect(runs.length).toBeGreaterThan(0);
    for (const run of runs) expect(run).toMatch(/^[\s\S]*?firing: \{ name: "[\w-]+" \}/);
  });

  it("hands every Workers batch and firing only to the consumers that continue the trace", () => {
    const manifest = { member: "notes", actions: [] } as unknown as StackraManifest;
    const content = emitWorkerEntry(WORKER_NOTES_IR, manifest)?.content ?? "";
    const queues = content.slice(content.indexOf("  queues: {"), content.indexOf("\n  },"));
    const handlers = queues
      .split("\n")
      .slice(1)
      .filter((line) => line.trim() !== "");
    expect(handlers.length).toBeGreaterThan(0);
    for (const handler of handlers)
      expect(handler).toMatch(/: (consumeJobBatch|\(batch, container\) => consumeEventBatch\()/);
    expect(content).toContain("createWorkerService(");
    const crons = content.slice(content.indexOf("  crons: {"));
    expect(crons).toMatch(/=> dispatchScheduled\(controller, container,/);
  });
});

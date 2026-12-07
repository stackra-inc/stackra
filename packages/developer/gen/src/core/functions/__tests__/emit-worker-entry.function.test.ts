/**
 * Stackra file contract:
 * Purpose: unit tests of `emitWorkerEntry`: the notes Workers service's `.stackra/entry/worker.ts` imports the Workers
 *          wiring and boot, never `@stackra/app/server` or a `/node` entry; maps each consumed job queue to
 *          `consumeJobBatch` and each consumed event queue to `consumeEventBatch` with its topic's owning service (this
 *          service when no source names one); embeds the planner's rows as a const `CronTriggerPlan`
 *          (`cronTriggerPlanOf`) and binds each named task it lists (`relay`, with the deployment identity: the
 *          member and the wire names it publishes, STA-1792; `sweep`, `workflows`) for `dispatchScheduled`, which
 *          runs each as a step of its own after the tick; adds
 *          `hyperdriveInvocation` as the scope, `routeRealtimeUpgrade` as the upgrade hook, the Secrets Store refs, the
 *          version proof and probes; re-exports each Durable Object class once; refuses a cron row no handler runs; and
 *          writes nothing without a Workers target.
 * Boundary: test only; the queue and scheduler lanes' planners are mocked with the fixture's rows, and the event
 *           queues' owners with one sibling-owned queue.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0542 (decisions 1, 4 and 5); ADR 0511 (decision 11: the verified
 *                     producer).
 */
import type { StackraManifest } from "@stackra/contracts";
import { describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { WORKER_NOTES_IR } from "#core/__tests__/fixtures/worker-notes-ir.fixture";
import { emitWorkerEntry } from "#core/functions/emit-worker-entry.function";
import { workerCronsOf } from "#core/functions/worker-crons-of.function";
import { workerEventOwnersOf } from "#core/functions/worker-event-owners-of.function";

vi.mock("#core/functions/worker-queues-of.function", async () => {
  const fixture = await import("#core/__tests__/fixtures/worker-notes-ir.fixture");
  return { workerQueuesOf: () => fixture.WORKER_NOTES_QUEUES };
});
vi.mock("#core/functions/worker-event-owners-of.function", () => ({
  // the fixture's event queue is published by a sibling, `tasks`, whose relay stamps it
  workerEventOwnersOf: vi.fn(() => new Map([["notes-note-created-v1", "tasks"]])),
}));
vi.mock("#core/functions/worker-crons-of.function", async () => {
  const fixture = await import("#core/__tests__/fixtures/worker-notes-ir.fixture");
  return { workerCronsOf: vi.fn(() => fixture.WORKER_NOTES_CRONS) };
});

const MANIFEST = { member: "notes", actions: [] } as unknown as StackraManifest;

describe(emitWorkerEntry, () => {
  const file = emitWorkerEntry(WORKER_NOTES_IR, MANIFEST);
  const content = file?.content ?? "";

  it("writes the entry over the Workers wiring and boot, never the server or a node entry", () => {
    expect(file?.path).toBe(".stackra/entry/worker.ts");
    expect(content).toContain('import { wiring } from "#stackra/wiring.worker";');
    expect(content).toContain('import { boot } from "#stackra/boot.worker";');
    expect(content).toContain('import { createWorkerService } from "@stackra/app/worker";');
    expect(content).toContain("export default createWorkerService(wiring, {");
    expect(content).not.toContain("@stackra/app/server");
    expect(content).not.toMatch(/from "@stackra\/[a-z-]+\/node"/);
    expect(content).toContain(" * Runtime: worker");
  });

  it("maps each consumed queue to the consumer of what it carries", () => {
    expect(content).toContain('    "notes-jobs": consumeJobBatch,');
    expect(content).toContain(
      '    "notes-note-created-v1": (batch, container) => consumeEventBatch(batch, container, "tasks"),',
    );
    expect(content).toContain('import { consumeJobBatch } from "@stackra/queue/worker";');
    expect(content).toContain(
      'import { consumeEventBatch, relayOutbox } from "@stackra/outbox/worker";',
    );
  });

  it("keys each queue handler by the name Runway deploys, its queue prefix first", () => {
    const workers = WORKER_NOTES_IR.workers;
    if (workers === undefined) throw new Error("the notes fixture has a Workers target");
    const prefixed = emitWorkerEntry(
      { ...WORKER_NOTES_IR, workers: { ...workers, queuePrefix: "acme-" } },
      MANIFEST,
    )?.content;
    expect(prefixed).toContain('    "acme-notes-jobs": consumeJobBatch,');
    expect(prefixed).toContain(
      '    "acme-notes-note-created-v1": (batch, container) => consumeEventBatch(batch, container, "tasks"),',
    );
  });

  it("hands an event queue no source names to the inbox with this service as its owner", () => {
    vi.mocked(workerEventOwnersOf).mockReturnValueOnce(new Map());
    const own = emitWorkerEntry(WORKER_NOTES_IR, MANIFEST)?.content ?? "";
    expect(own).toContain(
      '    "notes-note-created-v1": (batch, container) => consumeEventBatch(batch, container, "notes"),',
    );
    expect(own).not.toMatch(/: consumeEventBatch,/);
  });

  it("embeds the planner's Cron Trigger plan and hands its named tasks to the dispatch", () => {
    expect(content).toContain(
      'const CRON_PLAN: CronTriggerPlan = {\n  "* * * * *": { tick: true, fire: [], tasks: ["relay"] },\n};',
    );
    expect(content).toContain(
      [
        "const CRON_TASKS: Readonly<Record<string, CronTriggerTask>> = {",
        '  relay: (container) => relayOutbox(container, { service: "notes", publishes: [] }),',
        "};",
      ].join("\n"),
    );
    // dispatchScheduled runs each task as a step of its own, after the tick, so a failed tick never holds it back
    expect(content).toContain(
      '    "* * * * *": (controller, container) => dispatchScheduled(controller, container, CRON_PLAN, CRON_TASKS),',
    );
    expect(content).toContain(
      'import { type CronTriggerPlan, type CronTriggerTask, dispatchScheduled } from "@stackra/scheduler/worker";',
    );
  });

  it("connects the relay with the member and the wire names its manifest publishes (STA-1792)", () => {
    const publishing = {
      ...MANIFEST,
      events: [
        { kind: "integration", name: "notes.note.created.v1", class: "NoteCreated" },
        { kind: "domain", name: "note.drafted", class: "NoteDrafted" },
      ],
    } as unknown as StackraManifest;
    expect(emitWorkerEntry(WORKER_NOTES_IR, publishing)?.content).toContain(
      '  relay: (container) => relayOutbox(container, { service: "notes", publishes: ["notes.note.created.v1"] }),',
    );
  });

  it("binds the queue sweep and the workflow tick when the plan lists them", () => {
    vi.mocked(workerCronsOf).mockReturnValueOnce([
      { cron: "* * * * *", runs: "schedules relay sweep workflows" },
    ]);
    const swept = emitWorkerEntry(WORKER_NOTES_IR, MANIFEST)?.content ?? "";
    expect(swept).toContain(
      '  "* * * * *": { tick: true, crons: false, fire: [], tasks: ["relay","sweep","workflows"] },',
    );
    expect(swept).toContain("  sweep: (container) => publishDueJobs(container),");
    expect(swept).toContain("  workflows: (container, at) => tickWorkflows(container, at),");
    expect(swept).toContain(
      'import { consumeJobBatch, publishDueJobs } from "@stackra/queue/worker";',
    );
    expect(swept).toContain('import { tickWorkflows } from "@stackra/workflow";');
  });

  it("adds the selected drivers' scope and upgrade hook, the secrets, version and probes", () => {
    expect(content).toContain("  scopes: [hyperdriveInvocation],");
    expect(content).toContain("  upgrade: routeRealtimeUpgrade,");
    expect(content).toContain('    { name: "NOTES_SIGNING_KEY", binding: "NOTES_SIGNING_KEY" },');
    expect(content).toContain(
      '  version: { binding: "CF_VERSION_METADATA", header: "x-stackra-version", route: "/-/version" },',
    );
    expect(content).toContain('  probes: { health: "/healthz", ready: "/readyz" },');
    expect(content).toContain("  runway: runwayConfig,");
    expect(content).toContain("  routes: [],");
  });

  it("re-exports each Durable Object class once, for wrangler", () => {
    expect(content).toContain('export { LockObject } from "@stackra/locking/worker";');
    expect(content).toContain('export { RealtimeRoomObject } from "@stackra/realtime/worker";');
    expect(content).not.toContain("CacheObject");
  });

  it("fires a cron action of its own expression in triggers mode", () => {
    vi.mocked(workerCronsOf).mockReturnValueOnce([
      { cron: "0 3 * * *", runs: "fire:notes.digest" },
      { cron: "* * * * *", runs: "tick" },
    ]);
    const triggered = emitWorkerEntry(WORKER_NOTES_IR, MANIFEST)?.content ?? "";
    expect(triggered).toContain('  "0 3 * * *": { tick: false, fire: ["notes.digest"] },');
    expect(triggered).toContain(
      '    "0 3 * * *": (controller, container) => dispatchScheduled(controller, container, CRON_PLAN),',
    );
    expect(triggered).not.toContain("relayOutbox");
  });

  it("refuses a cron row no Workers handler runs", () => {
    vi.mocked(workerCronsOf).mockReturnValueOnce([{ cron: "* * * * *", runs: "vacuum" }]);
    expect(() => emitWorkerEntry(WORKER_NOTES_IR, MANIFEST)).toThrow(/unknown step: vacuum/);
  });

  it("writes nothing without a Workers target", () => {
    const { workers: _workers, ...engineOnly } = WORKER_NOTES_IR;
    expect(emitWorkerEntry(engineOnly, MANIFEST)).toBeUndefined();
  });
});

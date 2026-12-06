/**
 * Stackra file contract:
 * Purpose: unit tests of `emitWorkerFacts`: the facts of the notes Workers service equal the shared fixture
 *          (`worker-facts.json`, which Runway's schema tests parse too): entry, `nodejs_compat`, queues and crons from the
 *          lanes' planners, the selected Durable Objects, Hyperdrive with the compiled migrations, the R2 and KV
 *          bindings, the `@Secret` names, probes and version proof; every object's keys are sorted and the file ends
 *          with a newline; a service with no Workers target, or not a service, gets no file.
 * Boundary: test only; the queue and scheduler lanes' planners are mocked with the fixture's rows.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0542 (decision 2).
 */
import { readFileSync } from "node:fs";

import type { StackraManifest } from "@stackra/contracts";
import { describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { WORKER_NOTES_IR } from "#core/__tests__/fixtures/worker-notes-ir.fixture";
import { emitWorkerFacts } from "#core/functions/emit-worker-facts.function";

vi.mock("#core/functions/worker-queues-of.function", async () => {
  const fixture = await import("#core/__tests__/fixtures/worker-notes-ir.fixture");
  return { workerQueuesOf: () => fixture.WORKER_NOTES_QUEUES };
});
vi.mock("#core/functions/worker-crons-of.function", async () => {
  const fixture = await import("#core/__tests__/fixtures/worker-notes-ir.fixture");
  return { workerCronsOf: () => fixture.WORKER_NOTES_CRONS };
});

/** The shared facts fixture. */
const FIXTURE = readFileSync(
  new URL("../../__tests__/fixtures/worker-facts.json", import.meta.url),
  "utf8",
);

const MANIFEST = { member: "notes" } as unknown as StackraManifest;

/** Whether every object in `value` lists its keys in sorted order. */
function keysSorted(value: unknown): boolean {
  if (Array.isArray(value)) return value.every(keysSorted);
  if (typeof value !== "object" || value === null) return true;
  const keys = Object.keys(value);
  return (
    keys.every((key, index) => index === 0 || (keys[index - 1] ?? "") < key) &&
    Object.values(value).every(keysSorted)
  );
}

describe(emitWorkerFacts, () => {
  it("writes the facts Runway renders the bindings from, equal to the shared fixture", () => {
    const file = emitWorkerFacts(WORKER_NOTES_IR, MANIFEST);
    expect(file?.path).toBe(".stackra/worker/stackra-worker.json");
    const content = file?.content ?? "";
    expect(JSON.parse(content)).toEqual(JSON.parse(FIXTURE));
    expect(content.endsWith("}\n")).toBe(true);
    expect(keysSorted(JSON.parse(content))).toBe(true);
  });

  it("writes nothing without a Workers target or for another layout", () => {
    const { workers: _workers, ...engineOnly } = WORKER_NOTES_IR;
    expect(emitWorkerFacts(engineOnly, MANIFEST)).toBeUndefined();
    expect(emitWorkerFacts({ ...WORKER_NOTES_IR, layout: "package" }, MANIFEST)).toBeUndefined();
  });

  it("leaves the database out when no Workers environment selects Hyperdrive", () => {
    const facts = JSON.parse(
      emitWorkerFacts(
        { ...WORKER_NOTES_IR, runwayConfig: { production: {}, staging: {} } },
        MANIFEST,
      )?.content ?? "{}",
    ) as Record<string, unknown>;
    expect(facts["database"]).toBeUndefined();
    expect(facts["durableObjects"]).toEqual([]);
    expect(facts["buckets"]).toEqual([]);
  });
});

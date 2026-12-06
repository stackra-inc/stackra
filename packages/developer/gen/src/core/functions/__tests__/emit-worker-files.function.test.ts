/**
 * Stackra file contract:
 * Purpose: unit tests of `emitWorkerFiles` and of its place in `generateMember`: a Workers service gets the Workers
 *          wiring, boot, route table, facts and entry; a service with no Workers target gets none; and the snapshot
 *          the engine target keeps: `generateMember` on the commerce service writes exactly the same engine files, byte
 *          for byte, with or without a Workers target, the Workers target adding only its own paths.
 * Boundary: test only; the queue and scheduler lanes' planners are mocked (empty for commerce, the fixture's rows for
 *           notes).
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0542 (decisions 1 and 5: the engine output unchanged).
 */
import type { StackraManifest } from "@stackra/contracts";
import { describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { COMMERCE_IR } from "#core/__tests__/fixtures/commerce-ir.fixture";
import { WORKER_NOTES_IR } from "#core/__tests__/fixtures/worker-notes-ir.fixture";
import { WORKER_FILES } from "#core/constants/worker-files.constant";
import { emitWorkerFiles } from "#core/functions/emit-worker-files.function";
import { generateMember } from "#core/functions/generate-member.function";

vi.mock("#core/functions/worker-queues-of.function", () => ({ workerQueuesOf: () => [] }));
vi.mock("#core/functions/worker-crons-of.function", () => ({ workerCronsOf: () => [] }));

const MANIFEST = { member: "notes", actions: [] } as unknown as StackraManifest;

describe(emitWorkerFiles, () => {
  it("writes the Workers wiring, boot, facts and entry of a Workers service", () => {
    expect(emitWorkerFiles(WORKER_NOTES_IR, MANIFEST).map((file) => file.path)).toEqual([
      WORKER_FILES.wiring,
      WORKER_FILES.boot,
      WORKER_FILES.facts,
      WORKER_FILES.entry,
    ]);
  });

  it("writes nothing for a service no environment sends to Workers", () => {
    const { workers: _workers, ...engineOnly } = WORKER_NOTES_IR;
    expect(emitWorkerFiles(engineOnly, MANIFEST)).toEqual([]);
  });
});

describe("generateMember with and without a Workers target", () => {
  it("keeps every engine file byte for byte and adds only the Workers paths", () => {
    const engine = generateMember(COMMERCE_IR).files;
    const both = generateMember({ ...COMMERCE_IR, workers: WORKER_NOTES_IR.workers }).files;
    const workerPaths = new Set<string>(Object.values(WORKER_FILES));
    const engineOfBoth = both.filter((file) => !workerPaths.has(file.path));
    expect(engineOfBoth.map((file) => file.path)).toEqual(engine.map((file) => file.path));
    for (const [index, file] of engine.entries())
      expect(engineOfBoth[index]?.content, file.path).toBe(file.content);
    const added = both.filter((file) => workerPaths.has(file.path)).map((file) => file.path);
    expect(added).toContain(WORKER_FILES.entry);
    expect(added).toContain(WORKER_FILES.facts);
    expect(engine.some((file) => workerPaths.has(file.path))).toBe(false);
  });
});

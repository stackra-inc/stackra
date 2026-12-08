/**
 * Stackra file contract:
 * Purpose: unit tests of `emitWorkerFiles` and of its place in `generateMember`: a Workers service gets the Workers
 *          wiring, boot, the entity functions' stand-in and types of a Hyperdrive boot (STA-3765), route table, facts
 *          and entry; a service with no Workers target gets none; a port whose
 *          production driver a Worker cannot load refuses with `worker_driver_not_loadable` and no file; and the snapshot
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
    const { files, errors } = emitWorkerFiles(WORKER_NOTES_IR, MANIFEST);
    expect(errors).toEqual([]);
    expect(files.map((file) => file.path)).toEqual([
      WORKER_FILES.wiring,
      WORKER_FILES.boot,
      // the boot connects Hyperdrive, so the entity functions' stand-in and its types (STA-3765)
      WORKER_FILES.ormFunctions,
      WORKER_FILES.ormFunctionTypes,
      WORKER_FILES.facts,
      WORKER_FILES.entry,
    ]);
  });

  it("writes nothing for a service no environment sends to Workers", () => {
    const { workers: _workers, ...engineOnly } = WORKER_NOTES_IR;
    expect(emitWorkerFiles(engineOnly, MANIFEST)).toEqual({ files: [], errors: [] });
  });

  it("refuses, with no file, a port whose production driver a Worker cannot load", () => {
    // App's one `JsonWebKeys` driver is a server driver that does not declare it runs on workerd.
    const app = {
      package: "@stackra/app",
      manifest: {
        member: "app",
        package: "@stackra/app",
        version: "0.1.0",
        drivers: [
          {
            port: "JsonWebKeys",
            key: "app.JsonWebKeys",
            candidates: ["oidc"],
            classes: { oidc: { class: "OidcJsonWebKeysDriver", from: "@stackra/app/server" } },
          },
        ],
      },
    } as unknown as (typeof WORKER_NOTES_IR.dependencies)[number];
    const { files, errors } = emitWorkerFiles(
      { ...WORKER_NOTES_IR, dependencies: [...WORKER_NOTES_IR.dependencies, app] },
      MANIFEST,
    );
    expect(files).toEqual([]);
    expect(errors.map((error) => [error.code, error.subject])).toEqual([
      ["worker_driver_not_loadable", "app.JsonWebKeys"],
    ]);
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

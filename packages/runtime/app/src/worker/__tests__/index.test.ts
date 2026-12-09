/**
 * Stackra file contract:
 * Purpose: the consumer contract of the `./worker` entry: `createApp` (the template's Worker entry imports it) and the
 *          Workers service runtime of ADR 0542 (`createWorkerService` and its helpers, which gen's Workers entry
 *          imports) and the one-Worker app bundle (`createWorkerBundle`, which Runway's bundle entry imports) are the
 *          values, with the request guard base and the router's configs a Workers service binds, the dev-only gate
 *          gen's Workers boot asks (`workerDevRun` and its marker `WORKER_DEV_RUN`, STA-3793), and `WorkerRequest<E>`
 *          (its `context.ts` imports the type) carries the typed env.
 * Boundary: test only; imports the stand-in barrel through its `#worker` alias.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0295 (decision 8); ADR 0127 2026-10-24 note.
 */
import { describe, expect, expectTypeOf, it } from "@stackra/testing";

import * as worker from "#worker/index";
import type { WorkerApp, WorkerRequest } from "#worker/index";

describe("@stackra/app/worker", () => {
  it("exports exactly its values", () => {
    expect(Object.keys(worker).sort()).toEqual([
      "CorsConfig",
      "HttpConfig",
      "RequestGuard",
      "VisitorConfig",
      "WORKER_BUNDLE_DEFAULTS",
      "WORKER_DEV_RUN",
      "WORKER_PLATFORM",
      "WORKER_SERVICE_DEFAULTS",
      "WorkerHandlerMissingError",
      "WorkerSecretMissingError",
      "answerWorkerCall",
      "createApp",
      "createWorkerBundle",
      "createWorkerService",
      "matchWorkerRoute",
      "resolveWorkerEnv",
      "runController",
      "workerDevRun",
    ]);
  });

  it("types the request's env and resolves createApp to a WorkerApp", () => {
    expectTypeOf<WorkerRequest<{ site: string }>["env"]>().toEqualTypeOf<{ site: string }>();
    expectTypeOf(worker.createApp).returns.resolves.toEqualTypeOf<WorkerApp>();
  });
});

/**
 * Stackra file contract:
 * Purpose: unit tests of `checkWorkerImports`: a `src/worker/` file may import `node:` modules of
 *          `WORKER_NODE_BUILTINS` and any `.`, `./contracts` or `./worker` entry; a `node:fs`, a dynamic `node:net`, an
 *          `@scope/pkg/node` entry (also type-only or re-exported) and the package's own `#node/...` are findings with
 *          their line; comment lines, files outside `src/worker/`, and tests are not read.
 * Boundary: test only; pure function, no disk.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0542 (Enforcement).
 */
import assert from "node:assert/strict";

import { test } from "@stackra/testing";

import { checkWorkerImports } from "#node/functions/check-worker-imports.function";

const WORKER = "packages/runtime/queue/src/worker/drivers/x.driver.ts";

test("checkWorkerImports: lets the nodejs_compat modules and worker-safe entries through", () => {
  const src = [
    'import { AsyncLocalStorage } from "node:async_hooks";',
    'import { createHash } from "node:crypto";',
    'import { Driver } from "@stackra/container";',
    'import { BrokerPublisher } from "@stackra/queue/contracts";',
    'import { workerBinding } from "#worker/functions/worker-binding.function";',
    'import { env } from "cloudflare:workers";',
  ].join("\n");
  assert.deepEqual(checkWorkerImports(WORKER, src), []);
});

test("checkWorkerImports: flags a Node-only module and every ./node entry, with its line", () => {
  const src = [
    'import { readFile } from "node:fs/promises";',
    '// import { x } from "node:fs"; a comment line is skipped',
    'const net = await import("node:net");',
    'import type { Database } from "@stackra/database/node";',
    'export { QueueWorkerService } from "@stackra/queue/node";',
    'import { PostgresQueueDriver } from "#node/drivers/postgres-queue.driver";',
  ].join("\n");
  const findings = checkWorkerImports(WORKER, src);
  assert.equal(findings.length, 5);
  assert.match(findings[0] ?? "", /:1: imports node:fs\/promises/);
  assert.match(findings[1] ?? "", /:3: imports node:net/);
  assert.match(findings[2] ?? "", /:4: imports the \.\/node entry @stackra\/database\/node/);
  assert.match(findings[3] ?? "", /:5: imports the \.\/node entry @stackra\/queue\/node/);
  assert.match(findings[4] ?? "", /:6: imports the \.\/node entry #node\/drivers/);
});

test("checkWorkerImports: reads only the ./worker entry's sources, not its tests", () => {
  const src = 'import { readFile } from "node:fs";';
  assert.deepEqual(checkWorkerImports("packages/runtime/queue/src/node/a.ts", src), []);
  assert.deepEqual(
    checkWorkerImports("packages/runtime/queue/src/worker/__tests__/a.test.ts", src),
    [],
  );
  assert.deepEqual(checkWorkerImports("packages/runtime/queue/src/worker/a.test.ts", src), []);
});

test("checkWorkerImports: lets through a reviewed ./node import of that file only", () => {
  const src = 'import { PostgresQueueDriver } from "#node/drivers/postgres-queue.driver";';
  const reviewed = "packages/runtime/queue/src/worker/drivers/cloudflare-queues-queue.driver.ts";
  assert.deepEqual(checkWorkerImports(reviewed, src), []);
  // the same import from any other worker file is still a finding
  assert.equal(checkWorkerImports(WORKER, src).length, 1);
  // and another ./node import from the reviewed file too
  assert.equal(
    checkWorkerImports(
      reviewed,
      'import { QueueWorkerService } from "#node/services/queue-worker.service";',
    ).length,
    1,
  );
});

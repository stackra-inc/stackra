/**
 * Stackra file contract:
 * Purpose: unit tests of `workerDriverClosure` and `checkWorkerDriverClosure` over an in-memory repository: a `./node`
 *          driver that declares `worker` and reaches only `nodejs_compat` modules is clean; one that reaches `node:fs`
 *          through a shared helper in another package, and `pg` through its own `#node/...` import, is refused with
 *          both chains; a node-only driver with the same closure is reported but never a finding; a `./worker` driver
 *          is loadable without declaring; type-only imports are not edges; a consumer's manifest does not repeat a
 *          dependency's driver.
 * Boundary: test only; no disk, no git, no pnpm.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0542 (amendment of 2026-12-09); STA-3921.
 */
import assert from "node:assert/strict";

import { test } from "@stackra/testing";

import { checkWorkerDriverClosure } from "#node/functions/check-worker-driver-closure.function";
import { workerDriverClosure } from "#node/functions/worker-driver-closure.function";

/** The package that owns the drivers: `./node` and `./worker` entries and `#node/*`, `#core/*` imports. */
const QUEUE = "packages/runtime/queue";

/** A shared package whose root entry reaches `node:fs` through one helper. */
const SUPPORT = "packages/foundation/support";

/** The repository: path to contents. */
const REPO: Record<string, string> = {
  [`${QUEUE}/package.json`]: JSON.stringify({
    name: "@stackra/queue",
    imports: {
      "#node/*": ["./src/node/*", "./src/node/*.ts"],
      "#core/*": ["./src/core/*", "./src/core/*.ts"],
    },
    exports: {
      ".": { "@stackra/source": "./src/core/index.ts", default: "./dist/index.mjs" },
      "./node": { "@stackra/source": "./src/node/index.ts", default: "./dist/node.mjs" },
      "./worker": { "@stackra/source": "./src/worker/index.ts", default: "./dist/worker.mjs" },
    },
  }),
  [`${QUEUE}/stackra.manifest.json`]: JSON.stringify({
    drivers: [
      {
        port: "Queue",
        key: "queue.Queue",
        classes: {
          clean: {
            class: "CleanQueueDriver",
            from: "@stackra/queue/node",
            runtimes: ["node", "worker"],
          },
          dirty: {
            class: "DirtyQueueDriver",
            from: "@stackra/queue/node",
            runtimes: ["node", "worker"],
          },
          local: { class: "LocalQueueDriver", from: "@stackra/queue/node" },
          cloudflare: { class: "CloudflareQueueDriver", from: "@stackra/queue/worker" },
        },
      },
    ],
  }),
  [`${QUEUE}/src/core/index.ts`]: 'export { backoff } from "./backoff.function";',
  [`${QUEUE}/src/core/backoff.function.ts`]:
    'import { setTimeout } from "node:timers/promises";\nexport const backoff = setTimeout;',
  [`${QUEUE}/src/node/index.ts`]:
    'export { CleanQueueDriver } from "./drivers/clean-queue.driver";',
  [`${QUEUE}/src/node/drivers/clean-queue.driver.ts`]: [
    'import { AsyncLocalStorage } from "node:async_hooks";',
    'import type { Stats } from "node:fs";',
    'import { backoff } from "#core/backoff.function";',
    "export class CleanQueueDriver {}",
  ].join("\n"),
  [`${QUEUE}/src/node/drivers/dirty-queue.driver.ts`]: [
    'import { readConfig } from "@stackra/support";',
    'import { pool } from "#node/functions/pool.function";',
    "export class DirtyQueueDriver {}",
  ].join("\n"),
  [`${QUEUE}/src/node/drivers/local-queue.driver.ts`]: [
    'import { readConfig } from "@stackra/support";',
    "export class LocalQueueDriver {}",
  ].join("\n"),
  [`${QUEUE}/src/node/functions/pool.function.ts`]:
    'import { Pool } from "pg";\nexport const pool = new Pool();',
  [`${QUEUE}/src/worker/index.ts`]:
    'export { CloudflareQueueDriver } from "./drivers/cloudflare-queue.driver";',
  [`${QUEUE}/src/worker/drivers/cloudflare-queue.driver.ts`]: [
    'import { env } from "cloudflare:workers";',
    'import { Buffer } from "node:buffer";',
    "export class CloudflareQueueDriver {}",
  ].join("\n"),
  [`${SUPPORT}/package.json`]: JSON.stringify({
    name: "@stackra/support",
    exports: { ".": { "@stackra/source": "./src/core/index.ts" } },
  }),
  [`${SUPPORT}/src/core/index.ts`]: 'export * from "./read-config.function";',
  [`${SUPPORT}/src/core/read-config.function.ts`]:
    'import { readFileSync } from "fs";\nexport const readConfig = readFileSync;',
  // A consumer whose manifest repeats the queue's driver: not a second row.
  "services/notes/package.json": JSON.stringify({ name: "@stackra/notes-service" }),
  "services/notes/stackra.manifest.json": JSON.stringify({
    drivers: [
      {
        port: "Queue",
        key: "queue.Queue",
        classes: { cloudflare: { class: "CloudflareQueueDriver", from: "@stackra/queue/worker" } },
      },
    ],
  }),
};

/** The rows of the fixture repository. */
const rows = workerDriverClosure({
  files: Object.keys(REPO),
  read: (path) => REPO[path],
  members: [
    { name: "stackra", dir: "" },
    { name: "@stackra/queue", dir: QUEUE },
    { name: "@stackra/support", dir: SUPPORT },
    { name: "@stackra/notes-service", dir: "services/notes" },
  ],
});

/** The row of one candidate. */
const row = (driver: string) => rows.find((candidate) => candidate.driver === driver);

test("workerDriverClosure: one row per own driver, with entry, runtimes and loadability", () => {
  assert.deepEqual(
    rows.map(({ driver, entry, runtimes, declared, worker }) => ({
      driver,
      entry,
      runtimes,
      declared,
      worker,
    })),
    [
      {
        driver: "clean",
        entry: "node",
        runtimes: ["node", "worker"],
        declared: true,
        worker: true,
      },
      {
        driver: "cloudflare",
        entry: "worker",
        runtimes: ["worker"],
        declared: false,
        worker: true,
      },
      {
        driver: "dirty",
        entry: "node",
        runtimes: ["node", "worker"],
        declared: true,
        worker: true,
      },
      { driver: "local", entry: "node", runtimes: ["node"], declared: false, worker: false },
    ],
  );
});

test("workerDriverClosure: nodejs_compat modules, Cloudflare modules and type-only imports keep a closure clean", () => {
  assert.equal(row("clean")?.file, `${QUEUE}/src/node/drivers/clean-queue.driver.ts`);
  assert.equal(row("clean")?.clean, true);
  assert.equal(row("cloudflare")?.clean, true);
});

test("workerDriverClosure: a Node-only module in another package and a Node-only package are found with their chains", () => {
  assert.equal(row("dirty")?.clean, false);
  assert.deepEqual(row("dirty")?.violations, [
    {
      module: "node:fs",
      chain: [
        `${QUEUE}/src/node/drivers/dirty-queue.driver.ts`,
        `${SUPPORT}/src/core/index.ts`,
        `${SUPPORT}/src/core/read-config.function.ts`,
      ],
    },
    {
      module: "pg",
      chain: [
        `${QUEUE}/src/node/drivers/dirty-queue.driver.ts`,
        `${QUEUE}/src/node/functions/pool.function.ts`,
      ],
    },
  ]);
});

test("checkWorkerDriverClosure: refuses only the loadable driver, naming the port, the module and the chain", () => {
  assert.equal(row("local")?.clean, false);
  const findings = checkWorkerDriverClosure(rows);
  assert.equal(findings.length, 2);
  assert.match(
    findings[0] ?? "",
    /the Queue driver `dirty` \(DirtyQueueDriver from @stackra\/queue\/node\)/,
  );
  assert.match(findings[0] ?? "", /read-config\.function\.ts -> node:fs;/);
  assert.match(findings[0] ?? "", /drop "worker" from its runtimes/);
  assert.match(findings[1] ?? "", /pool\.function\.ts -> pg;/);
});

test("checkWorkerDriverClosure: a loadable driver with no source file is a finding", () => {
  const cloudflare = row("cloudflare");
  assert.ok(cloudflare);
  const missing = checkWorkerDriverClosure([{ ...cloudflare, file: undefined, clean: false }]);
  assert.equal(missing.length, 1);
  assert.match(missing[0] ?? "", /no source file declares CloudflareQueueDriver/);
});

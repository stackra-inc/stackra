/**
 * Stackra file contract:
 * Purpose: `emitWorkerSmokeTest(ir)`, `.stackra/tests/worker-smoke.worker.test.ts` for a service an environment sends to
 *          Cloudflare Workers (ADR 0542 decision 11): a `worker` tier test that bundles the service and starts it on
 *          real workerd through Miniflare (`workerHarnessFromBuild` of `@stackra/vitest-config/worker`), its Hyperdrive
 *          binding on the test Postgres (a pgbouncer in transaction mode where `STACKRA_WORKER_TEST_POOLED_URL` names
 *          one), then checks the health probe answers with the version proof header, the readiness probe answers once
 *          the container booted and the database answers, and every Cron Trigger runs its `scheduled` handler without
 *          an error. Probes, the version header and the crons come from gen's facts at run time, never literals.
 * Boundary: pure; `undefined` for a member with no Workers target, so a service no environment sends to Workers gets
 *           byte for byte what it got before. The test skips with its reason when the service has a database and no
 *           test Postgres is configured. Its presence makes gen write `.stackra/vitest.worker.config.ts`
 *           (`hasTierTests`), so `stackra test --tier worker` runs it.
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (decisions 1, 10 and 11); ADR 0182 (test tiers); ADR 0295 (decision 5: gen writes tool
 *                     files into `.stackra/`).
 */
import { WORKER_SMOKE_TEST } from "#core/constants/worker-smoke-test.constant";
import { generatedHeader } from "#core/functions/generated-header.function";
import type { GeneratedFile } from "#core/types/generated-file.type";
import type { MemberIR } from "#core/types/member-ir.type";

/**
 * The worker smoke test of `ir`, or `undefined` without a Workers target.
 *
 * @example
 * emitWorkerSmokeTest(ir)?.path; // ".stackra/tests/worker-smoke.worker.test.ts"
 */
export function emitWorkerSmokeTest(ir: MemberIR): GeneratedFile | undefined {
  if (ir.layout !== "service" || ir.workers === undefined) return undefined;
  const name = JSON.stringify(`${ir.package} on workerd`);
  return {
    path: WORKER_SMOKE_TEST,
    content: [
      generatedHeader({
        from: ".stackra/worker/stackra-worker.json and the build config `stackra runway workers:export` writes",
        purpose: `the worker smoke test of ${ir.package}: its Workers bundle on real workerd through Miniflare answers its probes with the version proof and runs each Cron Trigger.`,
        boundary:
          "`.worker.test.ts` under `.stackra/tests/`, one file after another; run by `stackra test --tier worker`. Skips when the service has a database and no test Postgres is configured.",
        runtime: "node",
      }),
      'import { readFileSync } from "node:fs";',
      'import { fileURLToPath } from "node:url";',
      "",
      "import {",
      "  type WorkerHarness,",
      "  workerHarnessFromBuild,",
      "  workerTestDatabase,",
      '} from "@stackra/vitest-config/worker";',
      'import { afterAll, beforeAll, describe, expect, it } from "vitest";',
      "",
      "/** What this test reads of gen's facts. */",
      "interface Facts {",
      "  readonly probes: { readonly health: string; readonly ready: string };",
      "  readonly versionProof: { readonly header: string };",
      "  readonly crons: readonly { readonly cron: string }[];",
      "  readonly database?: { readonly binding: string };",
      "}",
      "",
      "/** The member root: this file is `.stackra/tests/worker-smoke.worker.test.ts`. */",
      'const root = fileURLToPath(new URL("../..", import.meta.url));',
      "",
      "/** gen's facts: the probes, the version header and the crons come from them. */",
      "const facts = JSON.parse(",
      '  readFileSync(new URL("../worker/stackra-worker.json", import.meta.url), "utf8"),',
      ") as Facts;",
      "",
      "/** The test Postgres; its pooled URL is what the Hyperdrive binding reaches. */",
      "const database = workerTestDatabase();",
      "",
      `describe.skipIf(facts.database !== undefined && database === undefined)(${name}, () => {`,
      "  let worker: WorkerHarness | undefined;",
      "",
      "  beforeAll(async () => {",
      "    worker = await workerHarnessFromBuild({ root, database: database?.pooled });",
      "  });",
      "",
      "  afterAll(async () => {",
      "    await worker?.dispose();",
      "  });",
      "",
      '  it("answers its health probe and names the version that answered", async () => {',
      "    const answer = await worker!.fetch(facts.probes.health);",
      "    expect(answer.status).toBe(200);",
      "    expect(answer.headers.has(facts.versionProof.header)).toBe(true);",
      "  });",
      "",
      '  it("is ready: the container booted and its database answers", async () => {',
      "    const answer = await worker!.fetch(facts.probes.ready);",
      "    expect(answer.status).toBe(200);",
      "  });",
      "",
      '  it("runs each Cron Trigger without an error", async () => {',
      "    for (const cron of new Set(facts.crons.map((row) => row.cron)))",
      '      expect((await worker!.scheduled(cron)).outcome).toBe("ok");',
      "  });",
      "});",
      "",
    ].join("\n"),
  };
}

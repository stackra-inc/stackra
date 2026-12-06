/**
 * Stackra file contract:
 * Purpose: unit tests of `emitWorkerSmokeTest`: no file without a Workers target or outside a service (so engine-only
 *          output is unchanged), and for a service sent to Workers a `.worker.test.ts` under `.stackra/tests/` that
 *          starts the build through `workerHarnessFromBuild`, reads its probes, version header and crons from gen's
 *          facts, and skips when the service has a database and no test Postgres.
 * Boundary: test only; pure.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0542 (decisions 1 and 11).
 */
import { describe, expect, it } from "@stackra/testing";

import { emitWorkerSmokeTest } from "#core/functions/emit-worker-smoke-test.function";
import type { MemberIR } from "#core/types/member-ir.type";

/** A service IR with only what the emitter reads. */
const service = (workers: MemberIR["workers"]): MemberIR =>
  ({ package: "@acme/service-example", layout: "service", workers }) as unknown as MemberIR;

const WORKERS: NonNullable<MemberIR["workers"]> = {
  environments: ["staging"],
  cronMode: "tick",
  secretsStore: {},
  version: { binding: "CF_VERSION_METADATA", header: "x-stackra-version", route: "/-/version" },
  probes: { health: "/healthz", ready: "/readyz" },
};

describe("emitWorkerSmokeTest", () => {
  it("writes nothing without a Workers target or outside a service", () => {
    expect(emitWorkerSmokeTest(service(undefined))).toBeUndefined();
    expect(
      emitWorkerSmokeTest({ ...service(WORKERS), layout: "package" } as MemberIR),
    ).toBeUndefined();
  });

  it("writes a worker tier test driven by gen's facts", () => {
    const file = emitWorkerSmokeTest(service(WORKERS));
    expect(file?.path).toBe(".stackra/tests/worker-smoke.worker.test.ts");
    expect(file?.content).toContain('from "@stackra/vitest-config/worker";');
    expect(file?.content).toContain("workerHarnessFromBuild({ root, database: database?.pooled })");
    expect(file?.content).toContain("facts.probes.health");
    expect(file?.content).toContain("facts.versionProof.header");
    expect(file?.content).toContain("worker!.scheduled(cron)");
    expect(file?.content).toContain(
      'describe.skipIf(facts.database !== undefined && database === undefined)("@acme/service-example on workerd"',
    );
    // No literal probe path: they come from the facts.
    expect(file?.content).not.toContain('"/healthz"');
  });
});

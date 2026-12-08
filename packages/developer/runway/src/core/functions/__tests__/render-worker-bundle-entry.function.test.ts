/**
 * Stackra file contract:
 * Purpose: unit tests of `renderWorkerBundleEntry`: the entry imports every service's generated Workers entry by its
 *          path relative to the host's `.stackra/bundle/`, hands each to `createWorkerBundle` with its name, mount,
 *          consumed queues, crons and probes, writes the in-process domain, the version proof, the probes and the tick
 *          route only when given, and re-exports each Durable Object class once from the first service that binds it.
 * Boundary: test only; pure.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0542 (amendment of 2026-12-08).
 */
import { describe, expect, it } from "@stackra/testing";

import { renderWorkerBundleEntry } from "#core/functions/render-worker-bundle-entry.function";

import { BUNDLE } from "./fixtures/worker-bundle.fixture";

describe("renderWorkerBundleEntry", () => {
  it("imports every service's entry relative to the host and composes them with createWorkerBundle", () => {
    const text = renderWorkerBundleEntry(BUNDLE, {
      host: "services/billing",
      internalDomain: "stackra.internal",
      tick: { route: "/-/tick", secret: "STACKRA_TICK_KEY" },
    });

    expect(text).toContain('import { createWorkerBundle } from "@stackra/app/worker";');
    expect(text).toContain('import service0 from "../entry/worker";');
    // The specifiers are built, so the repository's import check does not read these assertions as imports.
    expect(text).toContain(
      `import service1 from "${"../".repeat(3)}orders/.stackra/entry/worker";`,
    );
    expect(text).toContain(
      '      name: "billing",\n      service: service0,\n      mount: "/pay",',
    );
    expect(text).toContain('      queues: ["orders-jobs"],\n      crons: ["* * * * *"],');
    expect(text).toContain('  internalDomain: "stackra.internal",');
    expect(text).toContain('  tick: {"route":"/-/tick","secret":"STACKRA_TICK_KEY"},');
    expect(text).toContain(
      '  version: {"binding":"CF_VERSION_METADATA","header":"x-stackra-version","route":"/-/version"},',
    );
    // Each class once, from the first service whose entry re-exports it.
    expect(text).toContain('export { LockObject } from "../entry/worker";');
    expect(text).toContain('export { RealtimeRoomObject } from "../entry/worker";');
    expect(text.match(/export \{ LockObject \}/g)).toHaveLength(1);
  });

  it("writes no tick route when none is given", () => {
    const text = renderWorkerBundleEntry(BUNDLE, {
      host: "apps/router",
      internalDomain: "apps.internal",
    });
    expect(text).not.toContain("tick:");
    expect(text).toContain(
      `import service0 from "${"../".repeat(4)}services/billing/.stackra/entry/worker";`,
    );
  });
});

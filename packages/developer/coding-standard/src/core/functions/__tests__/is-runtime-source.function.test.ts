/**
 * Stackra file contract:
 * Purpose: unit tests of `isRuntimeSource`: shipped source counts; tests, fixtures, stories, tooling, tool configs
 *          and generated code do not.
 * Boundary: test only.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0269 (tests import @stackra/testing); ADR 0232; STA-3950.
 */
import { describe, expect, it } from "@stackra/testing";

import { isRuntimeSource } from "#core/functions/is-runtime-source.function";

describe("isRuntimeSource", () => {
  it.each([
    "packages/runtime/queue/src/core/services/queue.service.ts",
    "services/health/src/health.module.ts",
    "workers/edge/src/main.ts",
    "apps/playground/src/main.tsx",
  ])("counts %s", (path) => {
    expect(isRuntimeSource(path)).toBe(true);
  });

  it.each([
    "packages/runtime/queue/src/core/services/__tests__/queue.service.test.ts",
    "packages/runtime/queue/src/a.spec.ts",
    "packages/runtime/queue/src/a.test-d.ts",
    "apps/playground/e2e/home.ts",
    "packages/developer/gen/src/node/__tests__/fixtures/a.ts",
    "packages/developer/gen/__golden__/service/expected/a.ts",
    "packages/experience/panel/src/a.stories.tsx",
    "tools/scripts/linear.mjs",
    "packages/developer/cli/scripts/build.mjs",
    ".agents/hooks/guard.mjs",
    "vite.config.ts",
    ".stackra/encore/main.ts",
    "packages/api-client/src/generated/client.ts",
    "packages/data/database/src/node/entities.gen.ts",
  ])("skips %s", (path) => {
    expect(isRuntimeSource(path)).toBe(false);
  });
});

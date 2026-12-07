/**
 * Stackra file contract:
 * Purpose: test config of @stackra/stackra-mobile: the shared node vitest preset with the include glob (tests sit in
 *          `__tests__` folders under src). The suites cover the line's contract files and its plain TypeScript (the
 *          screen registry, the chrome's messages); screens are checked in Expo Go or on a device.
 * Boundary: test configuration only. The line has no `stackra.config.ts`, so gen writes no config for it and this
 *           file is the whole config.
 * Runtime: node
 * Governing contract: ADR 0182 (testing strategy); ADR 0022 (test placement); ADR 0300 (published tooling presets).
 * Owner: release-operations · Secrets: forbidden
 */
import { stackraVitest } from "@stackra/vitest-config";
import { defineConfig, mergeConfig } from "vitest/config";

export default mergeConfig(
  stackraVitest,
  defineConfig({ test: { include: ["src/**/__tests__/**/*.test.ts"] } }),
);

/**
 * Stackra file contract:
 * Purpose: test config of @stackra/stackra-console: the React (jsdom) vitest preset. `test` runs the unit tier; the
 *          infixed tiers (`.int`, `.contract`, `.e2e`, `.load`) run under their own tasks.
 * Boundary: test configuration only. The line has no `stackra.config.ts`, so gen writes no config for it and this
 *           file is the whole config (no generated one to merge).
 * Runtime: node
 * Governing contract: ADR 0182 (testing strategy); ADR 0022 (test placement).
 */
import { stackraVitestReact } from "@stackra/vitest-config/preset-react";
import { defineConfig, mergeConfig } from "vitest/config";

export default mergeConfig(
  stackraVitestReact,
  defineConfig({
    test: {
      include: ["src/**/__tests__/**/*.test.{ts,tsx}"],
      exclude: ["**/*.{int,contract,e2e,load}.test.{ts,tsx}"],
    },
  }),
);

/**
 * Stackra file contract:
 * Purpose: test config of @figentra/docs — the shared vitest preset over the docs scripts' tests (the system-map
 *          renderer, the customer package index and its drift check, the customer pages' release-facts check, the
 *          runbook checks, each in `scripts/<name>/__tests__`), the Worker script's (`worker/__tests__`) and the guard
 *          of the unpublished legal drafts (`drafts/legal/__tests__`); the site itself has no TypeScript runtime to test.
 * Boundary: test configuration only.
 * Runtime: node
 * Governing contract: ADR 0182 (testing strategy); ADR 0300 (published tooling presets); ADR 0452 (the system map);
 *                     ADR 0185 decision 4 (the runbook checks, STA-27); launch checklist 2026-12-06 items A37 and B17
 *                     (the legal drafts); STA-1576.
 * Owner: the app owner · Secrets: forbidden
 */
import { stackraVitest } from "@stackra/vitest-config";
import { defineConfig, mergeConfig } from "vitest/config";

export default mergeConfig(
  stackraVitest,
  defineConfig({
    test: {
      include: [
        "scripts/**/__tests__/**/*.test.ts",
        "worker/**/__tests__/**/*.test.ts",
        "drafts/**/__tests__/**/*.test.ts",
      ],
    },
  }),
);

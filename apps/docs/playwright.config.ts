/**
 * Stackra file contract:
 * Purpose: Playwright config of @figentra/docs: the docs site's accessibility tier (`pnpm test:e2e`, STA-3392), Chromium
 *          only, against the prerendered site `pnpm build` writes, served by `scripts/serve-site/serve-site.ts` with the
 *          Worker's path rules on port 3720 (`STACKRA_DOCS_PORT` picks another). Suites live in
 *          `e2e/__tests__/<name>.e2e.test.ts` (ADR 0022 d3, the app e2e exception); `pnpm test` (vitest) never runs them.
 *          The turbo `test:e2e` task of this member depends on its `build`, so `turbo run test:e2e` builds the site first;
 *          run by hand, build first.
 * Boundary: test configuration only. It never builds the site itself: the build takes minutes, and a server that waits
 *           on it would hide a build failure behind a web-server timeout.
 * Runtime: node
 * Governing contract: ADR 0514 (the docs site); ADR 0183 (decision 2: axe on every journey); ADR 0182 (test tiers);
 *                     ADR 0022 (test placement).
 */
import { defineConfig, devices } from "@playwright/test";

const PORT = Number(process.env["STACKRA_DOCS_PORT"] || 3720);
const isCi = Boolean(process.env["CI"]);

export default defineConfig({
  testDir: "e2e",
  testMatch: "**/__tests__/*.e2e.test.ts",
  fullyParallel: true,
  forbidOnly: isCi,
  // No retries: a page that fails axe once is a finding, not a flake.
  retries: 0,
  // In CI the JSON report keeps each page's attached minor and moderate axe findings; the workflow uploads it.
  reporter: isCi
    ? [["github"], ["list"], ["json", { outputFile: "playwright-report/results.json" }]]
    : "list",
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    trace: "retain-on-failure",
    navigationTimeout: 30_000,
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    // node itself, not through pnpm: Playwright stops the server it started, and a pnpm wrapper can leave it running.
    command: `node scripts/serve-site/serve-site.ts ${PORT}`,
    url: `http://127.0.0.1:${PORT}`,
    reuseExistingServer: !isCi,
    timeout: 30_000,
  },
});

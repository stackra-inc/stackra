/**
 * Stackra file contract:
 * Purpose: `prodWatchPreset(options)`, the Playwright config of a member app's production watch (STA-3695, lifted from
 *          Tanel's `apps/e2e/playwright.prod.config.ts`): `.prod.test.ts` specs run read-only against the live origin,
 *          one project per locale, device and colour scheme (`ar-phone-dark`), Chromium only, one retry so a network
 *          blip is not an alert, two workers so the run stays gentle on production, and a trace kept on failure. No
 *          web server: the app is already live. The specs use `watchFaults` and `blockWrites`.
 * Boundary: pure apart from reading `CI`.
 * Runtime: node
 * Governing contract: ADR 0182 (the e2e tier); STA-3695.
 */
import { devices, type PlaywrightTestConfig } from "@playwright/test";

import type { ProdWatchPresetOptions } from "#e2e/prod-watch/prod-watch-preset-options.type";

/** A production watch spec. */
const PROD_FILE = /\.prod\.test\.ts$/;

/** The emulated device of each device name. */
const DEVICES = { desktop: "Desktop Chrome", phone: "Pixel 7" } as const;

/**
 * The Playwright config of a production watch.
 *
 * @example
 * export default prodWatchPreset({ root: import.meta.dirname, baseURL: "https://tanel.app" });
 */
export function prodWatchPreset(options: ProdWatchPresetOptions): PlaywrightTestConfig {
  const locales = options.locales ?? ["en", "ar"];
  const kinds = options.devices ?? ["desktop", "phone"];
  const schemes = options.colorSchemes ?? ["light", "dark"];
  return {
    testDir: options.root,
    testMatch: PROD_FILE,
    fullyParallel: true,
    workers: 2,
    retries: 1,
    forbidOnly: process.env["CI"] !== undefined,
    use: { baseURL: options.baseURL, trace: "retain-on-failure", serviceWorkers: "block" },
    projects: locales.flatMap((locale) =>
      kinds.flatMap((kind) =>
        schemes.map((colorScheme) => ({
          name: `${locale}-${kind}-${colorScheme}`,
          use: { ...devices[DEVICES[kind]], locale, colorScheme },
        })),
      ),
    ),
  };
}

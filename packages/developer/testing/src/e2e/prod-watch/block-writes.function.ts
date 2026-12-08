/**
 * Stackra file contract:
 * Purpose: `blockWrites(page, options)`, keeps the production watch read-only (STA-3695): every first-party request
 *          that writes (any method but GET, HEAD and OPTIONS) is answered in the browser with `200 {}` and never reaches
 *          production, so a submit path runs end to end with nothing stored, mailed or charged. Reads go through.
 * Boundary: installs one Playwright route on the page; a third party's request is left alone (the watch never submits
 *           to one). It never signs anyone in: the watch has no credentials.
 * Runtime: node
 * Governing contract: STA-3695.
 */
import type { Page } from "@playwright/test";

import { isFirstParty } from "#e2e/prod-watch/is-first-party.function";
import type { WatchFaultsOptions } from "#e2e/prod-watch/watch-faults-options.type";

/** The methods that only read. */
const READS = new Set(["GET", "HEAD", "OPTIONS"]);

/**
 * Answers every first-party write of `page` in the browser.
 *
 * @param page - the Playwright page, before it navigates.
 * @param options - the first-party hosts.
 * @returns the writes it answered, as `<method> <url>`, for a spec that wants to assert the submit happened.
 * @example
 * const writes = await blockWrites(page, { firstParty: ["tanel.app"] });
 * await page.getByRole("button", { name: "Send" }).click();
 * expect(writes).toContain("POST https://api.tanel.app/contact");
 */
export async function blockWrites(page: Page, options: WatchFaultsOptions): Promise<string[]> {
  const answered: string[] = [];
  await page.route("**/*", async (route) => {
    const request = route.request();
    if (READS.has(request.method()) || !isFirstParty(request.url(), options.firstParty)) {
      await route.continue();
      return;
    }
    answered.push(`${request.method()} ${request.url()}`);
    await route.fulfill({ status: 200, contentType: "application/json", body: "{}" });
  });
  return answered;
}

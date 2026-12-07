/**
 * Stackra file contract:
 * Purpose: `readStartupRecord(page, surface)`, the startup record written into the page as
 *          `<script type="application/json" id="stackra-startup">`, or `undefined` when the page holds none (a static
 *          surface that keeps it in `startup.json`, or the shell run alone).
 * Boundary: reads the DOM only; a record that is not JSON or lacks the required fields is refused, never guessed.
 *           `loadStartupRecord` decides what an absent record means.
 * Runtime: browser
 * Governing contract: ADR 0437 (decision 3).
 */
import { checkStartupRecord } from "#src/boot/check-startup-record.function";
import { STARTUP_RECORD_ID } from "#src/constants/startup-record-id.constant";
import type { StartupRecord } from "#src/types/startup-record.type";

/**
 * The page's inline startup record, if any.
 *
 * @throws Error when the record is not JSON or misses `product`, `locales` or `bundles`.
 * @example
 * const record = readStartupRecord(document);
 */
export function readStartupRecord(page: Document): StartupRecord | undefined {
  const element = page.getElementById(STARTUP_RECORD_ID);
  if (element === null) return undefined;
  return checkStartupRecord(JSON.parse(element.textContent ?? ""), `#${STARTUP_RECORD_ID}`);
}

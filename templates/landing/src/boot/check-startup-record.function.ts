/**
 * Stackra file contract:
 * Purpose: `checkStartupRecord(value, where)`, a parsed startup record checked for the fields the shell cannot boot
 *          without (`product`, `locales.default`, `bundles`) and, when it names one, an `api` base that is an
 *          http(s) URL, so a bundle never calls an address the page made up.
 * Boundary: pure; refuses, never repairs. Shared by the inline record and the static `startup.json`.
 * Runtime: browser
 * Governing contract: ADR 0437 (decision 3); ADR 0436 (amendment of 2026-12-04, decision 4).
 */
import type { StartupRecord } from "#src/types/startup-record.type";

/**
 * `value` as a startup record.
 *
 * @param where - where it was read, for the error.
 * @throws Error when a required field is missing or the `api` base is not an http(s) URL.
 * @example
 * checkStartupRecord(JSON.parse(text), "./startup.json");
 */
export function checkStartupRecord(value: unknown, where: string): StartupRecord {
  const record = value as Partial<StartupRecord> | null;
  if (
    typeof record?.product !== "string" ||
    typeof record.locales?.default !== "string" ||
    !Array.isArray(record.bundles)
  )
    throw new Error(`The ${where} record misses product, locales or bundles`);
  if (record.api !== undefined && !/^https?:\/\/[^/]/.test(record.api))
    throw new Error(`The ${where} record's api is not an http(s) URL: ${String(record.api)}`);
  return record as StartupRecord;
}

/**
 * Stackra file contract:
 * Purpose: proves every `tenancy::forms.*` message the form schemas give (`TENANCY_FORM_MESSAGES`) has its words in
 *          both shipped catalogues, English and Arabic, so a kit page never shows a raw key, and an Arabic screen never
 *          shows English (review L7); and that the Arabic words are not the English ones copied.
 * Boundary: test only; reads the shipped catalogues from `assets/lang/{en,ar}/tenancy.json`.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0080; ADR 0231; STA-3298.
 */
import { readFileSync } from "node:fs";

import { describe, expect, it } from "@stackra/testing";

import { TENANCY_FORM_MESSAGES } from "#contracts/constants/tenancy-form-messages.constant";

/** The `forms` words of a shipped catalogue. */
const formsOf = (locale: string) =>
  (
    JSON.parse(
      readFileSync(
        new URL(`../../../../assets/lang/${locale}/tenancy.json`, import.meta.url),
        "utf8",
      ),
    ) as { readonly forms: Readonly<Record<string, string>> }
  ).forms;

describe("TENANCY_FORM_MESSAGES", () => {
  it("has English and Arabic words for every key, the Arabic ones in Arabic", () => {
    const en = formsOf("en");
    const ar = formsOf("ar");
    for (const key of Object.values(TENANCY_FORM_MESSAGES)) {
      const path = key.replace("tenancy::forms.", "");
      expect(en[path], key).toBeTruthy();
      expect(ar[path], key).toMatch(/[؀-ۿ]/);
    }
  });
});

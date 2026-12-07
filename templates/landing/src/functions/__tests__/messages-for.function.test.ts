/**
 * Stackra file contract:
 * Purpose: proves `messagesFor` reads a locale's base language (Arabic for `ar-EG`), falls back to English, and that
 *          every language in `LANDING_MESSAGES` has every word English has, so no chrome text is missing in Arabic.
 * Boundary: the function and the constant alone.
 * Runtime: node (vitest)
 * Governing contract: ADR 0268 (R15); ADR 0080; ADR 0022 (test placement).
 */
import { describe, expect, it } from "vitest";

import { LANDING_MESSAGES } from "#src/constants/landing-messages.constant";

import { messagesFor } from "../messages-for.function";

describe("messagesFor", () => {
  it("reads the base language and falls back to English", () => {
    expect(messagesFor("ar-EG")).toBe(LANDING_MESSAGES["ar"]);
    expect(messagesFor("AR")).toBe(LANDING_MESSAGES["ar"]);
    expect(messagesFor("fr")).toBe(LANDING_MESSAGES["en"]);
  });

  it("has every English word in every language, none empty", () => {
    const keys = Object.keys(LANDING_MESSAGES["en"] ?? {}).sort();
    for (const [language, words] of Object.entries(LANDING_MESSAGES)) {
      expect(Object.keys(words).sort(), language).toEqual(keys);
      for (const word of Object.values(words)) expect(word.trim(), language).not.toBe("");
    }
  });
});

/**
 * Stackra file contract:
 * Purpose: proves `messagesOf` and `titleOf`: the first shipped language among the device's wins (Arabic right to
 *          left), English is the fallback, every language fills every key English has, and a screen title resolves
 *          to the locale's entry, then English, then the first given.
 * Boundary: unit test.
 * Runtime: node (vitest)
 * Governing contract: ADR 0439 (decision 2).
 */
import { describe, expect, it } from "vitest";

import { SHELL_MESSAGES } from "#src/shell/constants/shell-messages.constant";
import { messagesOf } from "#src/shell/functions/messages-of.function";
import { titleOf } from "#src/shell/functions/title-of.function";

describe("messagesOf", () => {
  it("picks the first shipped language, right to left for Arabic", () => {
    expect(messagesOf(["fr-FR", "ar-EG", "en"])).toMatchObject({ locale: "ar", rtl: true });
    expect(messagesOf(["ar_SA"]).messages.home).toBe("الرئيسية");
  });

  it("falls back to English", () => {
    expect(messagesOf(["fr-FR"])).toMatchObject({ locale: "en", rtl: false });
    expect(messagesOf([])).toMatchObject({ locale: "en", rtl: false });
  });

  it("fills every key in every language", () => {
    const keys = Object.keys(SHELL_MESSAGES["en"] ?? {}).sort();
    for (const [language, messages] of Object.entries(SHELL_MESSAGES)) {
      expect(Object.keys(messages).sort(), language).toEqual(keys);
      for (const value of Object.values(messages)) expect(value.trim(), language).not.toBe("");
    }
  });
});

describe("titleOf", () => {
  it("resolves a title by locale, then English, then the first entry", () => {
    expect(titleOf("Orders", "ar")).toBe("Orders");
    expect(titleOf({ en: "Orders", ar: "الطلبات" }, "ar")).toBe("الطلبات");
    expect(titleOf({ en: "Orders", ar: "الطلبات" }, "fr")).toBe("Orders");
    expect(titleOf({ de: "Bestellungen" }, "fr")).toBe("Bestellungen");
  });
});

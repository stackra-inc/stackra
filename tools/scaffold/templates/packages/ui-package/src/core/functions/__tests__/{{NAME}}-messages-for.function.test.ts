/**
 * Stackra file contract:
 * Purpose: proves `{{CAMEL}}MessagesFor` reads a locale's base language (Arabic for `ar-EG`), falls back to English,
 *          and that every language has every English word, none empty, so no example part is missing Arabic.
 * Boundary: the function and the constant alone.
 * Runtime: node (vitest)
 * Governing contract: ADR 0268 (R15); ADR 0080; ADR 0022 (test placement).
 */
import { describe, expect, it } from "vitest";

import { {{CONSTANT}}_MESSAGES } from "#core/constants/{{NAME}}-messages.constant";

import { {{CAMEL}}MessagesFor } from "../{{NAME}}-messages-for.function";

describe("{{CAMEL}}MessagesFor", () => {
  it("reads the base language and falls back to English", () => {
    expect({{CAMEL}}MessagesFor("ar-EG")).toBe({{CONSTANT}}_MESSAGES["ar"]);
    expect({{CAMEL}}MessagesFor("fr")).toBe({{CONSTANT}}_MESSAGES["en"]);
  });

  it("has every English word in every language, none empty", () => {
    const keys = Object.keys({{CONSTANT}}_MESSAGES["en"] ?? {}).sort();
    for (const [language, words] of Object.entries({{CONSTANT}}_MESSAGES)) {
      expect(Object.keys(words).sort(), language).toEqual(keys);
      for (const word of Object.values(words)) expect(word.trim(), language).not.toBe("");
    }
  });
});

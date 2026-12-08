/**
 * Stackra file contract:
 * Purpose: proves the `./native` entry registers the example screen under the package name, a name the mobile line
 *          accepts (lower-case letters, digits and hyphens), with a title in every language of the package.
 * Boundary: the register function alone, with a recording app; the screen module is replaced, so no React Native
 *           runtime loads under the test environment.
 * Runtime: node (vitest)
 * Governing contract: ADR 0439 (decision 2); ADR 0022 (test placement).
 */
import { describe, expect, it, vi } from "vitest";

import { {{CONSTANT}}_MESSAGES } from "#core/constants/{{NAME}}-messages.constant";

import register from "../native";

vi.mock("#native/{{NAME}}-screen/{{NAME}}-screen", () => ({ {{PASCAL}}Screen: () => null }));

describe("the native entry", () => {
  it("registers the example screen with a title per language", () => {
    const screens: { name: string; title: unknown; component: unknown }[] = [];
    register({ screen: (screen) => void screens.push(screen) });
    expect(screens).toHaveLength(1);
    expect(screens[0]?.name).toBe("{{NAME}}");
    expect(screens[0]?.name).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
    expect(screens[0]?.title).toEqual({
      en: {{CONSTANT}}_MESSAGES["en"]?.title,
      ar: {{CONSTANT}}_MESSAGES["ar"]?.title,
    });
    expect(typeof screens[0]?.component).toBe("function");
  });
});

/**
 * Stackra file contract:
 * Purpose: proves `collectScreens`: every module's `register` (or default) runs once with the build's capabilities and
 *          locale, screens come back in `order` then registration order, and each refusal (no register function, a
 *          throwing or rejecting register, a bad or repeated name) is reported without stopping the other modules.
 * Boundary: unit test; plain objects stand in for React components.
 * Runtime: node (vitest)
 * Governing contract: ADR 0439 (decision 2).
 */
import { describe, expect, it } from "vitest";

import { collectScreens } from "#src/shell/functions/collect-screens.function";
import type { MobileShell } from "#src/shell/types/mobile-shell.type";

const context = { capabilities: ["camera"], locale: "ar", rtl: true } as const;

describe("collectScreens", () => {
  it("runs register or the default export once, with the build's facts", async () => {
    const seen: Pick<MobileShell, "capabilities" | "locale" | "rtl">[] = [];
    const result = await collectScreens(
      [
        {
          register: (shell: MobileShell) => {
            seen.push({ capabilities: shell.capabilities, locale: shell.locale, rtl: shell.rtl });
            shell.screen({ name: "orders", title: "Orders", component: "Orders" });
          },
        },
        {
          default: async (shell: MobileShell) => {
            shell.screen({ name: "scan", title: { en: "Scan", ar: "مسح" }, component: "Scan" });
          },
        },
      ],
      context,
    );
    expect(seen).toEqual([{ capabilities: ["camera"], locale: "ar", rtl: true }]);
    expect(result.screens.map((screen) => screen.name)).toEqual(["orders", "scan"]);
    expect(result.problems).toEqual([]);
  });

  it("orders by `order` first, then by registration", async () => {
    const result = await collectScreens(
      [
        {
          register: (shell: MobileShell) => {
            shell.screen({ name: "a", title: "A", component: "A" });
            shell.screen({ name: "b", title: "B", component: "B", order: 2 });
            shell.screen({ name: "c", title: "C", component: "C", order: 1 });
            shell.screen({ name: "d", title: "D", component: "D" });
          },
        },
      ],
      context,
    );
    expect(result.screens.map((screen) => screen.name)).toEqual(["c", "b", "a", "d"]);
  });

  it("reports each refusal and keeps the other modules' screens", async () => {
    const result = await collectScreens(
      [
        {},
        {
          register: () => {
            throw new Error("boom");
          },
        },
        { register: () => Promise.reject(new Error("late")) },
        {
          register: (shell: MobileShell) => {
            shell.screen({ name: "Orders", title: "x", component: "x" });
            shell.screen({ name: "orders", title: "Orders", component: "Orders" });
            shell.screen({ name: "orders", title: "Again", component: "Again" });
          },
        },
      ],
      context,
    );
    expect(result.screens.map((screen) => [screen.name, screen.title])).toEqual([
      ["orders", "Orders"],
    ]);
    expect(result.problems).toEqual([
      "product module 0: exports no register(shell) function",
      "product module 1: register failed: boom",
      "product module 2: register failed: late",
      'product module 3: screen name "Orders" is not /^[a-z][a-z0-9-]*$/',
      'product module 3: screen "orders" is already registered',
    ]);
  });

  it("answers no screens and no refusals for the released line's empty list", async () => {
    expect(await collectScreens([], context)).toEqual({ screens: [], problems: [] });
  });
});

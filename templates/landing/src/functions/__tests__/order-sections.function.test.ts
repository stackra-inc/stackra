/**
 * Stackra file contract:
 * Purpose: proves `orderSections` orders by `order` (none last), then by key, keeps the first section of a taken key,
 *          and leaves its input as it was.
 * Boundary: the function alone.
 * Runtime: node (vitest)
 * Governing contract: ADR 0440 (decision 4); ADR 0022 (test placement).
 */
import { describe, expect, it } from "vitest";

import type { LandingSection } from "#src/types/landing-section.type";

import { orderSections } from "../order-sections.function";

describe("orderSections", () => {
  it("orders by order then key and drops a repeated key", () => {
    const input: LandingSection[] = [
      { key: "c", element: "c" },
      { key: "b", order: 2, element: "b" },
      { key: "a", order: 2, element: "a" },
      { key: "z", order: 1, element: "z" },
      { key: "a", order: 0, element: "a again" },
    ];
    expect(orderSections(input).map((section) => section.element)).toEqual(["z", "a", "b", "c"]);
    expect(input[0]?.key).toBe("c");
  });
});

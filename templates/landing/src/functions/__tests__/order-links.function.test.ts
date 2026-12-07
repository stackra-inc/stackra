/**
 * Stackra file contract:
 * Purpose: proves `orderLinks` orders by `order` (none last), then by label, and keeps the first link to a taken href.
 * Boundary: the function alone.
 * Runtime: node (vitest)
 * Governing contract: ADR 0436 (decision 2); ADR 0022 (test placement).
 */
import { describe, expect, it } from "vitest";

import { orderLinks } from "../order-links.function";

describe("orderLinks", () => {
  it("orders by order then label and drops a repeated href", () => {
    expect(
      orderLinks([
        { label: "Pricing", href: "/pricing" },
        { label: "About", href: "/about" },
        { label: "Console", href: "https://console.acme.example/", order: 9 },
        { label: "Start", href: "/start", order: 1 },
        { label: "Pricing again", href: "/pricing", order: 0 },
      ]).map((link) => link.label),
    ).toEqual(["Start", "Console", "About", "Pricing"]);
  });
});

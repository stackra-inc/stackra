/**
 * Stackra file contract:
 * Purpose: fixture tests of the page context in `@stackra/ai/contracts`: `PAGE_CONTEXT_V1_SCHEMA` takes ADR 0490
 *          decision 5's shape plus `v: 1` and `locale`, and survives a JSON round trip; it refuses a context without
 *          `v` or `locale`, another version, a malformed locale, the plan's `uiActions` (not adopted) and a record that
 *          is not a public id. `PAGE_CONTEXT_SCHEMA`, behind the core `PageContext` class, still takes a context of
 *          the shape before versioning, so the change is additive.
 * Boundary: test only.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0538 (decision 17); ADR 0490 (decision 5).
 */
import { describe, expect, expectTypeOf, it } from "@stackra/testing";

import { PAGE_CONTEXT_SCHEMA } from "#contracts/page-context/page-context-schema.constant";
import { PAGE_CONTEXT_V1_SCHEMA } from "#contracts/page-context/page-context-v1-schema.constant";
import type { PageContextV1 } from "#contracts/page-context/page-context-v1.type";

/** A value sent over the wire and read back: JSON text encoded to bytes and decoded again. */
const overTheWire = (value: unknown): unknown =>
  JSON.parse(new TextDecoder().decode(new TextEncoder().encode(JSON.stringify(value))));

const ORDER = "ord_01h2j3k4m5n6p7q8r9s0t1v2w3";

/** A full version 1 context. */
const FULL: PageContextV1 = {
  v: 1,
  locale: "ar-SA",
  app: "console",
  route: "order_detail",
  params: { orderId: ORDER },
  record: ORDER,
  selection: { ids: [ORDER], count: 1 },
  filters: { status: "open" },
  view: "mine",
  modal: { action: "orders.order.cancel", fields: ["reason"] },
};

describe("PAGE_CONTEXT_V1_SCHEMA", () => {
  it("takes 0490's shape plus v and locale, and round-trips through JSON", () => {
    expect(PAGE_CONTEXT_V1_SCHEMA.parse(overTheWire(FULL))).toEqual(FULL);
    const small = { v: 1, locale: "en", app: "console", route: "home", params: {} };
    expect(PAGE_CONTEXT_V1_SCHEMA.parse(small)).toEqual(small);
  });

  it.each([
    ["no v", { locale: "en", app: "console", route: "home", params: {} }],
    ["no locale", { v: 1, app: "console", route: "home", params: {} }],
    ["version 2", { v: 2, locale: "en", app: "console", route: "home", params: {} }],
    ["a bad locale", { v: 1, locale: "en_US", app: "console", route: "home", params: {} }],
    [
      "uiActions",
      { v: 1, locale: "en", app: "console", route: "home", params: {}, uiActions: ["navigate"] },
    ],
    [
      "a record that is not a public id",
      { v: 1, locale: "en", app: "a", route: "r", params: {}, record: "42" },
    ],
  ])("refuses a context with %s", (_why, context) => {
    expect(PAGE_CONTEXT_V1_SCHEMA.safeParse(context).success).toBe(false);
  });

  it("keeps the core schema additive: the shape before versioning still parses", () => {
    expect(
      PAGE_CONTEXT_SCHEMA.safeParse({ app: "console", route: "home", params: {} }).success,
    ).toBe(true);
    expect(PAGE_CONTEXT_SCHEMA.safeParse(FULL).success).toBe(true);
  });

  it("types v as the literal 1 and locale as required", () => {
    expectTypeOf<PageContextV1["v"]>().toEqualTypeOf<1>();
    expectTypeOf<PageContextV1["locale"]>().toEqualTypeOf<string>();
  });
});

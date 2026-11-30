/**
 * Stackra file contract:
 * Purpose: unit tests of `encoreWireTypes`: an object schema is an exported interface named by its class, fields in
 *          schema order, optional unless required; a `$ref` reaches and names its schema (an enum is a union alias);
 *          nullable, list, union, intersection, constant, record and nested object fields print as TypeScript; a
 *          keyword it cannot type is `any`; two schemas of one class name both take their module first; a taken name
 *          gets a number; a missing reference is reported, never invented; declarations are sorted and carry no comment.
 * Boundary: test only; pure input.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0237 (STA-2934 note).
 */
import { describe, expect, it } from "@stackra/testing";

import { encoreWireTypes } from "#core/functions/encore-wire-types.function";

const SCHEMAS = {
  "shop.OrderStatus": { type: "string", enum: ["pending", "paid", "cancelled"] },
  "shop.CancelOrderInput": {
    type: "object",
    required: ["orderId"],
    properties: {
      orderId: { type: "string", pattern: "^ord_[0-9A-Za-z]{26}$" },
      reason: { type: "string", maxLength: 200 },
      attempts: { type: "integer", minimum: 1, default: 1 },
    },
  },
  "shop.CancelOrderOutput": {
    type: "object",
    required: ["cancelledAt"],
    properties: {
      status: { $ref: "#/schemas/shop.OrderStatus", default: "cancelled" },
      cancelledAt: { type: ["string", "null"], format: "date-time" },
    },
  },
  "shop.Everything": {
    type: "object",
    required: ["lines", "tags", "meta", "kind", "either", "both", "address", "free", "dash-name"],
    properties: {
      lines: { type: "array", items: { $ref: "#/schemas/shop.CancelOrderInput" } },
      tags: { type: "array", items: { type: ["string", "null"] } },
      meta: { type: "object", additionalProperties: { type: "number" } },
      kind: { const: "order" },
      either: { anyOf: [{ type: "string" }, { type: "boolean" }] },
      both: { allOf: [{ $ref: "#/schemas/shop.CancelOrderOutput" }] },
      address: { type: "object", required: ["city"], properties: { city: { type: "string" } } },
      free: { description: "@Field(zod): described by its zod schema" },
      "dash-name": { type: "boolean" },
    },
  },
  "orders.Summary": { type: "object", properties: { count: { type: "integer" } } },
  "billing.Summary": { type: "object", properties: { total: { type: "integer" } } },
  "shop.Empty": { type: "object", properties: {} },
};

describe(encoreWireTypes, () => {
  it("writes an object schema as an interface named by its class, reaching and naming what it references", () => {
    const wire = encoreWireTypes(SCHEMAS, ["shop.CancelOrderInput", "shop.CancelOrderOutput"]);
    expect(wire.declarations).toEqual([
      [
        "export interface CancelOrderInput {",
        "  orderId: string;",
        "  reason?: string;",
        "  attempts?: number;",
        "}",
      ].join("\n"),
      [
        "export interface CancelOrderOutput {",
        "  status?: OrderStatus;",
        "  cancelledAt: string | null;",
        "}",
      ].join("\n"),
      'export type OrderStatus = "pending" | "paid" | "cancelled";',
    ]);
    expect(wire.names.get("shop.OrderStatus")).toBe("OrderStatus");
    expect(wire.missing).toEqual([]);
  });

  it("prints lists, records, constants, unions, intersections, nested objects, any and quoted names", () => {
    const everything = encoreWireTypes(SCHEMAS, ["shop.Everything"]).declarations.find((line) =>
      line.startsWith("export interface Everything"),
    );
    expect(everything).toBe(
      [
        "export interface Everything {",
        "  lines: CancelOrderInput[];",
        "  tags: (string | null)[];",
        "  meta: Record<string, number>;",
        '  kind: "order";',
        "  either: string | boolean;",
        "  both: CancelOrderOutput;",
        "  address: {",
        "    city: string;",
        "  };",
        "  free: any;",
        '  "dash-name": boolean;',
        "}",
      ].join("\n"),
    );
  });

  it("names two schemas of one class name by their module first, and numbers a taken name", () => {
    const wire = encoreWireTypes(
      SCHEMAS,
      ["orders.Summary", "billing.Summary"],
      new Set(["OrdersSummary"]),
    );
    expect(wire.names.get("billing.Summary")).toBe("BillingSummary");
    expect(wire.names.get("orders.Summary")).toBe("OrdersSummary2");
    expect(encoreWireTypes(SCHEMAS, ["shop.Empty"], new Set(["Empty"])).declarations).toEqual([
      "export interface Empty2 {}",
    ]);
  });

  it("reports a reference to no schema instead of inventing one", () => {
    const wire = encoreWireTypes(
      { "shop.Holder": { type: "object", properties: { gone: { $ref: "#/schemas/shop.Gone" } } } },
      ["shop.Holder", "shop.Absent"],
    );
    expect(wire.missing).toEqual(["shop.Absent", "shop.Gone"]);
    expect(wire.declarations).toEqual(["export interface Holder {\n  gone?: any;\n}"]);
  });

  it("writes no comment, which Encore would read as API documentation", () => {
    const text = encoreWireTypes(SCHEMAS, Object.keys(SCHEMAS)).declarations.join("\n");
    expect(text).not.toMatch(/\/\/|\/\*/);
  });
});

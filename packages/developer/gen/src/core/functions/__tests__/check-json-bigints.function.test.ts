/**
 * Stackra file contract:
 * Purpose: unit tests of `checkJsonBigints`: a model field stored as JSON that holds a `bigint` (a `bigint[]`, a
 *          record of them, a nested shape, a shape it extends, a union member, a model addition's field) is refused
 *          with `bigint_in_json`; a top-level `bigint` column, a relation, a schema shape that is not a model, and a
 *          self-referencing shape without one pass.
 * Boundary: test only; the commerce IR fixture with shapes added.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0133 (decision 2, as amended 2026-11-26); STA-1414.
 */
import { describe, expect, it } from "@stackra/testing";

import { COMMERCE_IR } from "#core/__tests__/fixtures/commerce-ir.fixture";
import { checkJsonBigints } from "#core/functions/check-json-bigints.function";
import type { FieldIR } from "#core/types/field-ir.type";
import type { MemberIR } from "#core/types/member-ir.type";
import type { ShapeIR } from "#core/types/shape-ir.type";
import type { TypeDesc } from "#core/types/type-desc.type";

/** A field of `type`. */
const field = (name: string, type: TypeDesc): FieldIR => ({
  name,
  optional: false,
  nullable: false,
  type,
  rules: [],
});

/** A shape of `kind` in the `ledger` module. */
const shape = (
  name: string,
  kind: string,
  fields: FieldIR[],
  extra: Partial<ShapeIR> = {},
): ShapeIR => ({
  name,
  kind,
  module: "ledger",
  file: `src/modules/ledger/${name}.ts`,
  importPath: `#modules/ledger/${name}`,
  fields,
  relations: [],
  ...extra,
});

/** The fixture with `shapes` added. */
const withShapes = (...shapes: ShapeIR[]): MemberIR => ({
  ...COMMERCE_IR,
  shapes: [...COMMERCE_IR.shapes, ...shapes],
});

const POSITION = shape("Position", "schema", [field("at", { kind: "bigint" })]);
const NESTED = shape("Nested", "schema", [
  field("position", { kind: "schema", module: "ledger", name: "Position" }),
]);
const EXTENDED = shape("Extended", "schema", [field("label", { kind: "string" })], {
  base: { kind: "member", module: "ledger", name: "Position" },
});
const LOOP = shape("Loop", "schema", [
  field("next", { kind: "schema", module: "ledger", name: "Loop" }),
  field("count", { kind: "number" }),
]);

describe(checkJsonBigints, () => {
  it("passes the fixture", () => {
    expect(checkJsonBigints(COMMERCE_IR)).toEqual([]);
  });

  it.each<[string, TypeDesc]>([
    ["a bigint[]", { kind: "array", element: { kind: "bigint" } }],
    ["a record of bigints", { kind: "record", value: { kind: "bigint" } }],
    ["a nested shape", { kind: "schema", module: "ledger", name: "Nested" }],
    ["a shape extending one", { kind: "schema", module: "ledger", name: "Extended" }],
    [
      "a list of shapes",
      { kind: "array", element: { kind: "schema", module: "ledger", name: "Position" } },
    ],
    [
      "a union member",
      {
        kind: "union",
        discriminator: "kind",
        members: [{ module: "ledger", name: "Position" }],
      },
    ],
  ])("refuses %s holding a bigint on a model", (_name, type) => {
    const errors = checkJsonBigints(
      withShapes(POSITION, NESTED, EXTENDED, shape("Ledger", "model", [field("entries", type)])),
    );
    expect(errors).toEqual([
      expect.objectContaining({
        code: "bigint_in_json",
        file: "src/modules/ledger/Ledger.ts",
        subject: "Ledger",
        message: expect.stringContaining("Ledger.entries is a JSON column that holds a bigint"),
        fix: expect.stringContaining("`t.bigint`"),
      }),
    ]);
    expect(errors[0]?.severity).toBeUndefined();
  });

  it("refuses a model addition's field too", () => {
    const errors = checkJsonBigints(
      withShapes(
        shape("LedgerExtras", "model_addition", [
          field("marks", { kind: "array", element: { kind: "bigint" } }),
        ]),
      ),
    );
    expect(errors.map((error) => error.code)).toEqual(["bigint_in_json"]);
  });

  it("passes a bigint column, a relation, a non-model shape and a self-referencing shape without one", () => {
    const relation = shape(
      "Account",
      "model",
      [
        field("balance", { kind: "bigint" }),
        field("owner", { kind: "schema", module: "ledger", name: "Nested" }),
        field("chain", { kind: "schema", module: "ledger", name: "Loop" }),
      ],
      { relations: ["owner"] },
    );
    const input = shape("ImportInput", "schema", [
      field("positions", { kind: "array", element: { kind: "bigint" } }),
    ]);
    expect(checkJsonBigints(withShapes(POSITION, NESTED, LOOP, relation, input))).toEqual([]);
  });
});

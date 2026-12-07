/**
 * Stackra file contract:
 * Purpose: unit tests of `parseFields`: each `<name>:<type>[?]` becomes a camelCase property, a snake_case column,
 *          its type, decorator and Blueprint call, and a nullable flag; `json` is a `jsonb` column typed `Json` and
 *          `enum(<a>|<b>)` the model's `Enum.of` (STA-3474); each doc is a purpose sentence naming the owner that
 *          passes `checkDocFile` (three words or more, ADR 0007, STA-3462); an empty list is none; a bad entry, an
 *          unknown type, a repeated name, a name the scaffold writes itself and a bad enum are refused.
 * Boundary: test only; pure.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0294 (decision 20); ADR 0159.
 */
import { checkDocFile } from "@stackra/repo-checks/node";
import { describe, expect, it } from "@stackra/testing";

import { CliUsageError } from "#node/errors/cli-usage.error";
import { parseFields } from "#node/feature-scaffold/functions/parse-fields.function";

describe(parseFields, () => {
  it("reads each field's property, column, type, decorator, column call and nullability", () => {
    expect(parseFields("title:string,due_at:timestamp?,count:int,paid:bool")).toEqual([
      {
        name: "title",
        column: "title",
        type: "string",
        nullable: false,
        decorators: ["@Str({ max: 255 })"],
        doc: "The title of the row.",
        blueprint: 't.string("title", 255)',
      },
      {
        name: "dueAt",
        column: "due_at",
        type: "Date",
        nullable: true,
        decorators: [],
        doc: "The due at of the row.",
        blueprint: 't.timestamp("due_at")',
      },
      {
        name: "count",
        column: "count",
        type: "number",
        nullable: false,
        decorators: ["@Int"],
        doc: "The count of the row.",
        blueprint: 't.integer("count")',
      },
      {
        name: "paid",
        column: "paid",
        type: "boolean",
        nullable: false,
        decorators: [],
        doc: "True when paid.",
        blueprint: 't.boolean("paid")',
      },
    ]);
  });

  it("reads a json field and an enum field with its type, import, codes and column call (STA-3474)", () => {
    expect(
      parseFields("details:json?,status:enum(draft|sent)", {
        module: "orders",
        className: "Order",
        stem: "order",
      }),
    ).toEqual([
      {
        name: "details",
        column: "details",
        type: "Json",
        nullable: true,
        decorators: [],
        doc: "The details of the order.",
        blueprint: 't.jsonb("details")',
        typeImport: { name: "Json", from: "@stackra/contracts" },
      },
      {
        name: "status",
        column: "status",
        type: "OrderStatus",
        nullable: false,
        decorators: [],
        doc: "The status: one of draft or sent.",
        blueprint: 't.enum("status", ["draft", "sent"])',
        typeImport: { name: "OrderStatus", from: "#modules/orders/enums/order-status.enum" },
        enumValues: ["draft", "sent"],
      },
    ]);
  });

  it("names the owner in each doc, so a one-word field still reads as a purpose sentence", () => {
    const fields = parseFields("title:string,notes:text?,paid:bool", undefined, "order line");

    expect(fields.map((field) => field.doc)).toEqual([
      "The title of the order line.",
      "The notes of the order line.",
      "True when paid.",
    ]);
    // With the owner model (a migration's `--model`, a new model), its class names the docs, in words.
    expect(
      parseFields("title:string", {
        module: "orders",
        className: "OrderLine",
        stem: "order-line",
      })[0]?.doc,
    ).toBe("The title of the order line.");
    // The doc-standard rule an app's `stackra check` runs: every property doc is a sentence, not a label.
    const source = [
      "/**",
      " * Stackra file contract:",
      " * Purpose: a fixture class holding the parsed fields.",
      " * Boundary: test data.",
      " * Runtime: node",
      " * Governing contract: ADR 0007.",
      " */",
      "",
      "/** A fixture of the parsed fields. */",
      "export class Fixture {",
      ...fields.flatMap((field) => [`  /** ${field.doc} */`, `  ${field.name}!: ${field.type};`]),
      "}",
      "",
    ].join("\n");
    expect(checkDocFile("src/fixture.ts", source)).toEqual([]);
  });

  it("is empty for no list", () => {
    expect(parseFields(undefined)).toEqual([]);
    expect(parseFields(" ")).toEqual([]);
  });

  it.each([
    ["title", '--fields: "title" is not <name>:<type>, such as title:string or due_at:timestamp?'],
    [
      "Title:string",
      '--fields: "Title:string" is not <name>:<type>, such as title:string or due_at:timestamp?',
    ],
    [
      "title:money",
      '--fields: "money" is not a type; one of string, text, int, bool, timestamp, uuid, json, enum(<a>|<b>)',
    ],
    ["title:string,title:text", "--fields: title is named twice"],
    ["createdAt:timestamp", "--fields: createdAt is written by the scaffold itself"],
    [
      "status:enum(draft|sent)",
      "--fields: status is an enum, which belongs to a model: name the model (--model) whose module gets its enum",
    ],
    [
      "status:enum()",
      "--fields: status's codes are snake_case words separated by |, such as status:enum(draft|sent|paid)",
    ],
  ])("refuses %s", (spec, message) => {
    expect(() => parseFields(spec)).toThrow(new CliUsageError(message));
  });
});

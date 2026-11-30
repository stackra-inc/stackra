/**
 * Stackra file contract:
 * Purpose: `encoreWireTypes`, the TypeScript declarations a typed Encore endpoint is typed by (STA-2934): one exported
 *          interface (an object schema) or type alias (anything else) per manifest schema an endpoint's input or output
 *          reaches, written from the manifest's JSON Schema, so Encore's parser, its dashboard and `encore gen client`
 *          see plain wire types. A schema is named by its class (`shop.CancelOrderInput` is `CancelOrderInput`); two
 *          schemas of one name are both named with their module first (`BillingSummary`, `OrdersSummary`), and a name
 *          in `taken` gets a number. A string with a `format` (a date, a public id) is a `string` on the wire; a field
 *          is optional unless the schema lists it as required.
 * Boundary: pure; reads only the schemas given. A keyword it cannot type (a `@Field(zod)` description, `{}`) is `any`,
 *           which Encore accepts. A `$ref` to no schema in `schemas` is reported in `missing`, never invented. The
 *           declarations are sorted by name and carry no comment: Encore reads a leading comment as API documentation.
 * Runtime: isomorphic
 * Governing contract: ADR 0237 (STA-2934 note: typed endpoints); ADR 0294 (decision 21: the derived endpoint).
 */
import { pascalCase } from "@stackra/support";

import { schemaKeyOf } from "#core/functions/schema-key-of.function";
import type { EncoreWireTypes } from "#core/types/encore-wire-types.type";

/** A JSON Schema node, read loosely. */
type Node = Readonly<Record<string, unknown>>;

/** The TypeScript type of each scalar JSON Schema type. */
const SCALARS: Readonly<Record<string, string>> = {
  string: "string",
  integer: "number",
  number: "number",
  boolean: "boolean",
  null: "null",
};

/** The class name of a schema key (`shop.Order` is `Order`). */
function short(key: string): string {
  return key.slice(key.lastIndexOf(".") + 1);
}

/** A property name as TypeScript writes it: bare when it is an identifier, quoted otherwise. */
function propertyName(name: string): string {
  return /^[A-Za-z_$][\w$]*$/.test(name) ? name : JSON.stringify(name);
}

/** `type` wrapped in parentheses when it is a union or an intersection, so `[]` applies to all of it. */
function element(type: string): string {
  return /[|&]/.test(type) ? `(${type})` : type;
}

/**
 * The wire types of the schemas `roots` reach.
 *
 * @param schemas - every schema by key (the manifest's `schemas`, a hosted package's too).
 * @param roots - the schema keys an endpoint names as its input or output.
 * @param taken - names the file already binds, which a declaration never takes.
 * @example
 * encoreWireTypes({ "shop.Ping": { type: "object", properties: { at: { type: "string" } } } }, ["shop.Ping"]).declarations;
 * // ["export interface Ping {\n  at?: string;\n}"]
 */
export function encoreWireTypes(
  schemas: Readonly<Record<string, unknown>>,
  roots: readonly string[],
  taken: ReadonlySet<string> = new Set(),
): EncoreWireTypes {
  const reached: string[] = [];
  const missing = new Set<string>();
  const visit = (node: unknown): void => {
    if (typeof node !== "object" || node === null) return;
    if (Array.isArray(node)) {
      for (const item of node) visit(item);
      return;
    }
    const key = schemaKeyOf(node);
    if (key !== undefined) reach(key);
    for (const [name, value] of Object.entries(node)) if (name !== "$ref") visit(value);
  };
  const reach = (key: string): void => {
    if (reached.includes(key) || missing.has(key)) return;
    if (!(key in schemas)) {
      missing.add(key);
      return;
    }
    reached.push(key);
    visit(schemas[key]);
  };
  for (const root of roots) reach(root);

  // A class name, unless two reached schemas share it: then the module first, for both.
  const names = new Map<string, string>();
  const used = new Set(taken);
  // oxlint-disable-next-line unicorn/no-array-sort -- sorts a copy made here; toSorted is ES2023 and the base lib is ES2022
  for (const key of [...reached].sort()) {
    const clash = reached.some((other) => other !== key && short(other) === short(key));
    const base = clash
      ? `${pascalCase(key.slice(0, key.lastIndexOf(".")))}${short(key)}`
      : short(key);
    let name = base;
    for (let index = 2; used.has(name); index += 1) name = `${base}${index}`;
    used.add(name);
    names.set(key, name);
  }

  const typeOf = (node: unknown, indent: string): string => {
    if (typeof node !== "object" || node === null || Array.isArray(node)) return "any";
    const schema = node as Node;
    const key = schemaKeyOf(schema);
    if (key !== undefined) return names.get(key) ?? "any";
    if ("const" in schema) return JSON.stringify(schema["const"]);
    if (Array.isArray(schema["enum"]))
      return schema["enum"].map((value) => JSON.stringify(value)).join(" | ");
    for (const keyword of ["anyOf", "oneOf"] as const)
      if (Array.isArray(schema[keyword]))
        return [...new Set(schema[keyword].map((part) => typeOf(part, indent)))].join(" | ");
    if (Array.isArray(schema["allOf"]))
      return schema["allOf"].map((part) => element(typeOf(part, indent))).join(" & ");
    const declared = schema["type"];
    const kinds = Array.isArray(declared) ? declared : declared === undefined ? [] : [declared];
    if (kinds.length === 0)
      return typeof schema["properties"] === "object" ? objectOf(schema, indent) : "any";
    return kinds
      .map((kind) => {
        if (kind === "array") return `${element(typeOf(schema["items"], indent))}[]`;
        if (kind === "object") return objectOf(schema, indent);
        return SCALARS[String(kind)] ?? "any";
      })
      .join(" | ");
  };
  /** An object schema inline: its properties, or a record of its additional properties. */
  const objectOf = (schema: Node, indent: string): string => {
    const properties = schema["properties"];
    if (typeof properties !== "object" || properties === null) {
      const additional = schema["additionalProperties"];
      return `Record<string, ${typeof additional === "object" ? typeOf(additional, indent) : "any"}>`;
    }
    return `{\n${fieldsOf(schema, `${indent}  `)}\n${indent}}`;
  };
  /** The field lines of an object schema, in the schema's order. */
  const fieldsOf = (schema: Node, indent: string): string => {
    const required = new Set(Array.isArray(schema["required"]) ? schema["required"] : []);
    return Object.entries((schema["properties"] ?? {}) as Node)
      .map(
        ([name, field]) =>
          `${indent}${propertyName(name)}${required.has(name) ? "" : "?"}: ${typeOf(field, indent)};`,
      )
      .join("\n");
  };

  const declarations = reached
    .map((key) => {
      const name = names.get(key) ?? key;
      const schema = schemas[key] as Node;
      const object =
        typeof schema === "object" &&
        schema !== null &&
        (schema["type"] === "object" || schema["type"] === undefined) &&
        typeof schema["properties"] === "object" &&
        schemaKeyOf(schema) === undefined;
      if (!object) return `export type ${name} = ${typeOf(schema, "")};`;
      const fields = fieldsOf(schema, "  ");
      return fields === ""
        ? `export interface ${name} {}`
        : `export interface ${name} {\n${fields}\n}`;
    })
    // oxlint-disable-next-line unicorn/no-array-sort -- sorts the array mapped here; toSorted is ES2023 and the base lib is ES2022
    .sort((left, right) => (nameOf(left) < nameOf(right) ? -1 : 1));
  // oxlint-disable-next-line unicorn/no-array-sort -- sorts a copy made here; toSorted is ES2023 and the base lib is ES2022
  return { names, declarations, missing: [...missing].sort() };
}

/** The declared name of a declaration line. */
function nameOf(declaration: string): string {
  return /^export (?:interface|type) (\w+)/.exec(declaration)?.[1] ?? declaration;
}

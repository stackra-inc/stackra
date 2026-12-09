/**
 * Stackra file contract:
 * Purpose: `emitSchemas`, the shape compiler's output for one module: `.stackra/gen/schemas/<module>.ts`, reached as
 *          `#stackra/schemas/<module>`, with one `X$` per enum and shape, a type `X$Check` per shape that makes the type
 *          checker prove the schema's output equals the class's fields, an `X$` alias per config class naming its
 *          schema (none when the member ships that `X$` itself), one `registerSchemas` call linking each class to its `X$` (gap G1), and beside it one
 *          `registerChanges` call linking each `Change<Subject>` class to its subject (ADR 0118, 0141 notes).
 * Boundary: pure. Names are qualified by the file (one file per module), so a class name used in two modules never
 *           collides; zod is imported only when the file builds a schema. A `@Hidden` field is left out of `X$` and of `X$Check` (stackra-260); `@Lowercase` compiles to
 *           `.toLowerCase()` after `.trim()`. A settings section field is `.prefault(() => ({}))` (STA-1826). `?:` compiles to `.exactOptional()`, `Date` to the ISO 8601 codec, `Money` to its codec, an enum
 *           to its codes in source order; a member base is `.extend`ed and a package base's shipped `X$` gets only new
 *           defaults, except a field a config override narrows to fewer literals, which gets its own schema (STA-3603). A field naming a shape declared later in the file (itself, or a cycle) is a zod getter, so a
 *           cycle still loads and its type is inferred (STA-1683). A
 *           `Translated` field is a locale map decoded through `Translated.of` (`TranslatedStrings` to `{ values }`),
 *           its `@Str` rules on each text; an `Upload<Bucket>` field is `@stackra/media`'s `Upload.schema`. A bare
 *           `PublicId` checks the format with any prefix; a prefix union is a union of `publicId(prefix)`. A `@stackra/*` type with a shipped `X$` imports that schema
 *           (as `ShippedX$`) instead of compiling the shape again (STA-1290). A `@Field(zod)` hatch brings the imports its
 *           source uses (one named as an `X$` this file declares comes in as `HatchX$`, STA-2215), and a nullable field is `.nullable()` once, even when the hatch already says it (STA-1293). A
 *           form over a consumed shape of `#stackra/clients/<service>` extends that class's `schema` static (aliased
 *           `Remote<Name>`), picked, omitted or made partial first when it derives from it (STA-1363).
 *          A shape with initializers also gets a `declare module "<its import path>"` augmentation naming them in the
 *          type-only `~defaults` brand, so `CallInput` makes them optional (STA-1694); a model or a generic shape gets
 *          none. A
 *          literal object or array default is a `withDefault` factory typed by the field's output; the check leaves out a
 *          model's getters and reads a generic shape over `any` arguments; a driver name no driver of reaches the member
 *          is any string (STA-1605).
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decision 26: the shape compiler); ADR 0305 (rules 1 and 14); registry v3.1 gap G1;
 *                     ADR 0162 (decision 2); ADR 0222 (decision 2); ADR 0260 (decision 2: remote shapes); STA-1365
 *                     (an `I18nKey` field is a string cast to the brand).
 */
import { BOUNDED_SHAPE_KINDS } from "#core/constants/bounded-shape-kinds.constant";
import { DEFAULT_STRING_MAX_LENGTH } from "#core/constants/default-string-max-length.constant";
import { generatedHeader } from "#core/functions/generated-header.function";
import { importLines } from "#core/functions/import-lines.function";
import type { ClassValue } from "#core/types/class-value.type";
import type { FieldDefault } from "#core/types/field-default.type";
import type { FieldIR } from "#core/types/field-ir.type";
import type { FieldRule } from "#core/types/field-rule.type";
import type { MemberIR } from "#core/types/member-ir.type";
import type { RegexValue } from "#core/types/regex-value.type";
import type { ShapeIR } from "#core/types/shape-ir.type";
import type { TypeDesc } from "#core/types/type-desc.type";

/** The shape kinds whose class gets no `~defaults` brand: a config's `X$` is its schema, a model is no call input. */
const BRANDLESS_KINDS: ReadonlySet<string> = new Set(["config", "model", "model_addition"]);

/** The import map of the file under construction. */
type Imports = Map<string, Map<string, boolean>>;

/** Records `name` from `from`; a value use wins over a type-only use. */
function use(imports: Imports, from: string, name: string, typeOnly = false): void {
  const names = imports.get(from) ?? new Map<string, boolean>();
  names.set(name, typeOnly && (names.get(name) ?? true));
  imports.set(from, names);
}

/** A rule option as a TypeScript literal. */
function literal(value: unknown): string {
  if (typeof value === "object" && value !== null && "$regex" in value) {
    const regex = value as RegexValue;
    return `/${regex.$regex}/${regex.flags}`;
  }
  return JSON.stringify(value);
}

/** The method calls that apply the options of `rules` named `name`, in `map` order. */
function calls(
  rules: readonly FieldRule[],
  name: string,
  map: Readonly<Record<string, string>>,
): string {
  const options = rules.find((rule) => rule.name === name)?.options ?? {};
  return Object.entries(map)
    .filter(([key]) => options[key] !== undefined)
    .map(([key, method]) => `.${method}(${literal(options[key])})`)
    .join("");
}

/** The state shared by the expression builders of one file. */
interface Context {
  readonly module: string;
  readonly imports: Imports;
  readonly declared: Set<string>;
  /** Every `X$` this module file declares, which a hatch's import of the same name must not shadow (STA-2215). */
  readonly local: ReadonlySet<string>;
  /** The shape under construction carries a request from outside: its strings get a default `max` (STA-3979). */
  readonly bounded?: boolean;
  /**
   * The shapes a `Config({ schema })` of this member names: deploy-time values (a certificate chain, a service account
   * key) that a request never reaches, so they are never bounded by default.
   */
  readonly configSchemas?: ReadonlySet<string>;
}

/** A reference to the `X$` of a shape or enum: local, lazy when not yet declared, or imported from its module file. */
function reference(context: Context, module: string, name: string): string {
  if (module !== context.module) {
    use(context.imports, `./${module}`, `${name}$`);
    return `${name}$`;
  }
  return context.declared.has(name) ? `${name}$` : `z.lazy(() => ${name}$)`;
}

/** The zod expression of one type. */
function zodOf(
  context: Context,
  type: TypeDesc,
  rules: readonly FieldRule[],
  each: readonly FieldRule[],
): string {
  const { imports } = context;
  switch (type.kind) {
    case "string": {
      const trim = rules.some((rule) => rule.name === "Trim") ? ".trim()" : "";
      const lower = rules.some((rule) => rule.name === "Lowercase") ? ".toLowerCase()" : "";
      // A string with no stated `max` is bounded by default in a shape that carries a request (STA-3979 F10); a
      // stated `@Str({ max })`, however large, always wins.
      const str = rules.find((rule) => rule.name === "Str");
      const bounded =
        context.bounded === true && str?.options["max"] === undefined
          ? [
              ...rules.filter((rule) => rule.name !== "Str"),
              {
                name: "Str" as const,
                options: { ...str?.options, max: DEFAULT_STRING_MAX_LENGTH },
              },
            ]
          : rules;
      return `z.string()${trim}${lower}${calls(bounded, "Str", { min: "min", max: "max", pattern: "regex" })}`;
    }
    case "number": {
      return rules.some((rule) => rule.name === "Int")
        ? `z.number().int()${calls(rules, "Int", { min: "min", max: "max" })}`
        : `z.number()${calls(rules, "Num", { min: "min", max: "max", exclusiveMin: "gt" })}`;
    }
    case "boolean": {
      return "z.boolean()";
    }
    case "date": {
      use(imports, "@stackra/validation", "isoDateTime");
      return "isoDateTime()";
    }
    case "money": {
      use(imports, "@stackra/money", "money");
      return "money()";
    }
    case "json": {
      use(imports, "@stackra/validation", "json");
      return "json()";
    }
    case "geo": {
      const builder = { point: "geoPoint", polygon: "geoPolygon", line: "geoLine" }[type.shape];
      use(imports, "@stackra/validation", builder);
      return `${builder}()`;
    }
    case "duration": {
      use(imports, "@stackra/validation", "duration");
      return "z.string().transform(duration)";
    }
    case "translated": {
      const text = zodOf(context, { kind: "string" }, rules, []);
      if (type.form === "strings")
        return `z.record(z.string(), ${text}).transform((values) => ({ values }))`;
      use(imports, "@stackra/model", "Translated");
      return `z.record(z.string(), ${text}).transform((values) => Translated.of(values))`;
    }
    case "upload": {
      use(imports, "@stackra/media", "Upload");
      return "Upload.schema";
    }
    case "brand": {
      if (type.brand === "url") {
        use(imports, "@stackra/validation", "url");
        return "url()";
      }
      if (type.brand === "currency_code") {
        use(imports, "@stackra/money", "currencyCode");
        return "currencyCode()";
      }
      if (type.brand === "i18n_key") {
        use(imports, "@stackra/i18n", "I18nKey", true);
        return "z.string().transform((value) => value as I18nKey)";
      }
      use(imports, "@stackra/contracts", "Email", true);
      return "z.email().transform((value) => value as Email)";
    }
    case "public_id": {
      if (type.prefix === "" && type.prefixes === undefined) {
        use(imports, "@stackra/contracts", "PublicId", true);
        // Any registered prefix: the format of `publicId(prefix)` in @stackra/validation, prefix left open.
        return "z.string().regex(/^[a-z]{2,6}_[0-9a-hjkmnp-tv-z]{26}$/i).transform((value) => value as PublicId)";
      }
      use(imports, "@stackra/validation", "publicId");
      return type.prefixes === undefined
        ? `publicId(${JSON.stringify(type.prefix)})`
        : `z.union([${type.prefixes.map((prefix) => `publicId(${JSON.stringify(prefix)})`).join(", ")}])`;
    }
    case "enum": {
      return type.module === undefined
        ? `z.enum(${JSON.stringify(type.values)})`
        : reference(context, type.module, type.name);
    }
    case "driver_name": {
      // No driver of the port reaches this member (they live in a package it does not declare): any name, which the
      // container checks when it selects one; `z.enum([])` would refuse every value (STA-1605).
      return type.values.length === 0 ? "z.string()" : `z.enum(${JSON.stringify(type.values)})`;
    }
    case "schema": {
      return reference(context, type.module, type.name);
    }
    case "shipped": {
      // Aliased so it never collides with a member shape of the same name in this file.
      use(imports, type.from, `${type.name}$ as Shipped${type.name}$`);
      return `Shipped${type.name}$`;
    }
    case "array": {
      const unique = rules.some((rule) => rule.name === "List" && rule.options["unique"] === true)
        ? `.refine((items) => new Set(items.map((item) => JSON.stringify(item))).size === items.length, ` +
          `{ message: "validation::list.unique" })`
        : "";
      return `z.array(${elementOf(context, type.element, each)})${calls(rules, "List", { min: "min", max: "max" })}${unique}`;
    }
    case "record": {
      return `z.record(z.string(), ${elementOf(context, type.value, each)})`;
    }
    case "union": {
      const members = type.members.map((member) => reference(context, member.module, member.name));
      return `z.discriminatedUnion(${JSON.stringify(type.discriminator)}, [${members.join(", ")}])`;
    }
    case "hatch": {
      let source = type.source;
      for (const [name, from, typeOnly] of type.imports ?? []) {
        if (!context.local.has(name)) {
          use(imports, from, name, typeOnly === true);
          continue;
        }
        // `@Field(BaseX$.shape.f)` in an override of X: the import is aliased, since this file declares `X$` itself.
        const alias = `Hatch${name}`;
        use(imports, from, `${name} as ${alias}`, typeOnly === true);
        source = source.replaceAll(
          new RegExp(`(?<![\\w$])${name.replaceAll("$", "\\$")}(?![\\w$])`, "g"),
          alias,
        );
      }
      return source;
    }
  }
}

/**
 * `expression` with the default `value`. A literal object or array gets a factory, so two parses never share one
 * instance, through `withDefault`, which types the literal by the field's output: a nested code stays its literal, a
 * record value keeps its type and a nested duration may be its ISO 8601 text (TS2769, STA-1605; STA-1695 did arrays).
 * A platform constructor's value (Money) is immutable and a primitive is a plain `.default`.
 */
function defaulted(context: Context, expression: string, value: FieldDefault): string {
  for (const [name, from] of value.imports) use(context.imports, from, name);
  const isLiteral =
    typeof value.value === "object" && value.value !== null && value.imports.length === 0;
  if (!isLiteral) return `${expression}.default(${value.code})`;
  use(context.imports, "@stackra/validation", "withDefault");
  return `withDefault(${expression})(() => (${value.code}))`;
}

/** The zod expression of an array element or a map value, with the `each` rules as its own. */
function elementOf(context: Context, type: TypeDesc, rules: readonly FieldRule[]): string {
  return zodOf(context, type, rules, []);
}

/**
 * The zod expression of one field, with its nullability, default or optionality. A section of a settings class
 * (a schema-typed field with no initializer) is `.prefault(() => ({}))`, so a section nothing stored parses its own
 * field defaults; `.default` would skip the parse, and a stored non-object still fails.
 */
function fieldOf(context: Context, field: FieldIR, shape: ShapeIR): string {
  const own = field.rules.filter((rule) => rule.options["each"] !== true);
  const each = field.rules.filter((rule) => rule.options["each"] === true);
  let expression = zodOf(context, field.type, own, each);
  // A hatch may already end in `.nullable()`; nullable is applied once.
  if (field.nullable && !expression.endsWith(".nullable()")) expression += ".nullable()";
  if (field.default !== undefined) expression = defaulted(context, expression, field.default);
  else if (shape.kind === "settings" && field.type.kind === "schema" && !field.optional)
    expression += ".prefault(() => ({}))";
  // A hatch may already end in `.optional()`, whose output also admits `undefined`; `?:` under
  // exactOptionalPropertyTypes does not, so the `$Check` would fail (TS2344): it becomes `.exactOptional()` (STA-2022).
  else if (field.optional)
    expression = `${expression.replace(/\s*\.optional\(\)\s*$/, "")}.exactOptional()`;
  return expression;
}

/** The shapes of the module, each after the member shapes of the same module it builds on or refers to. */
function ordered(shapes: readonly ShapeIR[], module: string): ShapeIR[] {
  const own = shapes.filter((shape) => shape.module === module);
  const byName = new Map(own.map((shape) => [shape.name, shape]));
  const done = new Set<string>();
  const visiting = new Set<string>();
  const out: ShapeIR[] = [];
  const dependsOn = (type: TypeDesc): string[] => {
    if (type.kind === "schema") return type.module === module ? [type.name] : [];
    if (type.kind === "array") return dependsOn(type.element);
    if (type.kind === "record") return dependsOn(type.value);
    if (type.kind === "union")
      return type.members.filter((member) => member.module === module).map((member) => member.name);
    return [];
  };
  const visit = (shape: ShapeIR): void => {
    if (done.has(shape.name) || visiting.has(shape.name)) return; // a cycle is emitted with z.lazy
    visiting.add(shape.name);
    const base =
      shape.base?.kind === "member" && shape.base.module === module ? [shape.base.name] : [];
    for (const name of [...base, ...shape.fields.flatMap((field) => dependsOn(field.type))]) {
      const target = byName.get(name);
      if (target !== undefined) visit(target);
    }
    visiting.delete(shape.name);
    done.add(shape.name);
    out.push(shape);
  };
  for (const shape of own) visit(shape);
  return out;
}

/** A union of quoted keys (`"a" | "b"`) for an `Omit<>`. */
function quotedKeys(names: readonly string[]): string {
  return names.map((name) => JSON.stringify(name)).join(" | ");
}

/** A reference to a schema not declared yet, as `reference` writes it. */
const LAZY = /z\.lazy\(\(\) => (\w+\$)\)/;
const LAZY_ALL = new RegExp(LAZY.source, "g");

/** The `X$` declaration of one shape and its `X$Check`. */
function shapeOf(shared: Context, shape: ShapeIR): string[] {
  // The same sets and maps, with this shape's kind: only a request-carrying shape bounds its strings (STA-3979).
  const context: Context = {
    ...shared,
    bounded: BOUNDED_SHAPE_KINDS.has(shape.kind) && shared.configSchemas?.has(shape.name) !== true,
  };
  const lines = [`/** ${shape.kind} \`${shape.name}\` (${shape.file}). */`];
  // A `@Hidden` field never goes out on the wire: no `X$` key, and `X$Check` omits it like a relation (stackra-260).
  const wire = shape.fields.filter((field) => field.hidden !== true);
  const hidden = shape.fields.filter((field) => field.hidden === true).map((field) => field.name);
  // Built only where it is emitted: a package base's override reads `BaseX$.shape`, so a hatch's import would go
  // unused (TS6133, STA-2215 follow-up).
  const bodyOf = (): string[] =>
    wire.map((field) => {
      const expression = fieldOf(context, field, shape);
      // A shape not declared yet (this one, or a later one in a cycle) is read through a getter, which zod 4 infers and
      // evaluates only when parsing; `z.lazy` inside the object initializer is TS7022 (implicit any, STA-1683).
      return LAZY.test(expression)
        ? `  get ${field.name}() {\n    return ${expression.replaceAll(LAZY_ALL, "$1")};\n  },`
        : `  ${field.name}: ${expression},`;
    });
  const base = shape.base;
  if (base?.kind === "package") {
    const alias = `Base${base.name}$`;
    use(context.imports, base.from, `${base.name}$ as ${alias}`);
    const overrides = wire.map((field) => {
      // A narrowing override (`override target: "delivery"`) writes its own schema: the base's is wider (STA-3603).
      if (field.narrowed === true) return `  ${field.name}: ${fieldOf(context, field, shape)},`;
      if (field.default === undefined) return `  ${field.name}: ${alias}.shape.${field.name},`;
      return `  ${field.name}: ${defaulted(context, `${alias}.shape.${field.name}`, field.default)},`;
    });
    lines.push(`export const ${shape.name}$ = ${alias}.extend({`, ...overrides, "});");
  } else if (base?.kind === "member") {
    const parent = reference(context, base.module, base.name).replace(
      /^z\.lazy\(\(\) => (.*)\)$/,
      "$1",
    );
    lines.push(`export const ${shape.name}$ = ${parent}.extend({`, ...bodyOf(), "});");
  } else if (base?.kind === "remote") {
    // A consumed shape carries its schema as a static (`remoteShape` of @stackra/clients, STA-1363).
    const alias = `Remote${base.name}`;
    use(context.imports, base.from, `${base.name} as ${alias}`);
    const keys = JSON.stringify(
      Object.fromEntries((base.derive?.keys ?? []).map((key) => [key, true])),
    );
    const derived =
      base.derive?.helper === "PickType"
        ? `.pick(${keys})`
        : base.derive?.helper === "OmitType"
          ? `.omit(${keys})`
          : base.derive?.helper === "PartialType"
            ? ".partial()"
            : "";
    lines.push(
      `export const ${shape.name}$ = ${alias}.schema${derived}.extend({`,
      ...bodyOf(),
      "});",
    );
  } else lines.push(`export const ${shape.name}$ = z.object({`, ...bodyOf(), "});");
  context.declared.add(shape.name);
  // A driver-name field is `z.enum` of the names gen found, while `DriverName<P>` widens to every registered name
  // unless the port carries a `~key` brand: the check leaves it out on both sides (STA-1805).
  const drivers = wire
    .filter(
      (field) =>
        field.type.kind === "driver_name" ||
        (field.type.kind === "record" && field.type.value.kind === "driver_name"),
    )
    .map((field) => field.name);
  // A model's public getters are computed, never a wire field: `Fields` keeps them (a getter is a readonly property to
  // the checker), so the check leaves them out like a relation (STA-1605).
  const omitted = [...shape.relations, ...hidden, ...drivers, ...(shape.entity?.computed ?? [])];
  // A generic shape (an abstract base such as `ChangeBase<S>`) is checked over `any` arguments: its fields do not name
  // the parameters, and a bare `Fields<ChangeBase>` is TS2314 (STA-1605).
  const typed =
    shape.typeParameters === undefined
      ? shape.name
      : `${shape.name}<${shape.typeParameters.map(() => "any").join(", ")}>`;
  const fields =
    omitted.length > 0 ? `Omit<Fields<${typed}>, ${quotedKeys(omitted)}>` : `Fields<${typed}>`;
  const output =
    drivers.length > 0
      ? `Omit<z.output<typeof ${shape.name}$>, ${quotedKeys(drivers)}>`
      : `z.output<typeof ${shape.name}$>`;
  lines.push(`export type ${shape.name}$Check = Assert<Same<${output}, ${fields}>>;`, "");
  // A type cannot see an initializer: tell it which fields are defaulted, so `CallInput` makes them optional (STA-1694).
  // A generic class merges only with an interface of identical type parameters, constraints included (TS2428), so a
  // generic base gets none; each subclass lists the defaults it inherits in its own brand. A model gets none either: it
  // is never a call's input, and `EntitySchema<T>` names every key of `T`, so the brand would have to be listed in the
  // entity file, which a package checks with or without this file in the program (TS2741, TS2353; STA-1605).
  const defaults = shape.fields.filter((field) => field.default !== undefined);
  if (!BRANDLESS_KINDS.has(shape.kind) && shape.typeParameters === undefined && defaults.length > 0)
    lines.splice(
      -1,
      0,
      `declare module ${JSON.stringify(shape.importPath)} {`,
      `  interface ${shape.name} {`,
      `    readonly "~defaults"?: ${defaults.map((field) => JSON.stringify(field.name)).join(" | ")};`,
      "  }",
      "}",
      "",
    );
  return lines;
}

/**
 * The schemas file of one module.
 *
 * @param ir - the member read by discovery.
 * @param module - the module key whose shapes, enums and configs the file holds.
 * @example
 * emitSchemas(ir, "orders"); // the content of `.stackra/gen/schemas/orders.ts`
 */
export function emitSchemas(ir: MemberIR, module: string): string {
  const imports: Imports = new Map();
  const local = new Set(
    [
      ...ir.enums.filter((candidate) => candidate.module === module),
      ...ir.shapes.filter((candidate) => candidate.module === module),
      ...ir.classes.filter(
        (candidate) =>
          candidate.module === module &&
          (candidate.kind === "config" ||
            candidate.kind === "action" ||
            candidate.kind === "query"),
      ),
    ].map((declaration) => `${declaration.name}$`),
  );
  // The shapes some config of the member names as its schema: deploy-time data, never a request (STA-3979).
  const configSchemas = new Set(
    ir.classes
      .filter((candidate) => candidate.kind === "config")
      .flatMap((candidate) => {
        const schema = candidate.options["schema"] as ClassValue | undefined;
        return schema === undefined ? [] : [schema.$class];
      }),
  );
  const context: Context = { module, imports, declared: new Set(), local, configSchemas };
  const body: string[] = [];
  for (const declaration of ir.enums.filter((candidate) => candidate.module === module)) {
    body.push(
      `/** enum \`${declaration.name}\` (${declaration.file}), codes in source order. */`,
      `export const ${declaration.name}$ = z.enum(${JSON.stringify(declaration.values)});`,
      "",
    );
    context.declared.add(declaration.name);
  }
  const shapes = ordered(ir.shapes, module);
  for (const shape of shapes) {
    body.push(...shapeOf(context, shape));
    use(imports, shape.importPath, shape.name, shape.kind === "config");
  }
  // A config's `X$` the member ships itself (`SeoConfig$`, which a field hatch may import here) is never declared again:
  // a second `SeoConfig$` would shadow the import and read it before its initialization.
  const shipped = new Set(ir.files.flatMap((file) => file.names.map((entry) => entry.name)));
  for (const declaration of ir.classes) {
    const schema = declaration.options["schema"] as ClassValue | undefined;
    if (
      declaration.kind !== "config" ||
      declaration.module !== module ||
      schema === undefined ||
      shipped.has(`${declaration.name}$`)
    )
      continue;
    const target = ir.shapes.find((shape) => shape.name === schema.$class);
    if (target === undefined) continue;
    body.push(
      `/** config \`${declaration.name}\` (${declaration.file}): the schema of its \`Config({ schema })\`. */`,
      `export const ${declaration.name}$ = ${reference(context, target.module, target.name)};`,
      "",
    );
  }
  for (const declaration of ir.classes) {
    if (
      (declaration.kind !== "action" && declaration.kind !== "query") ||
      declaration.module !== module ||
      // A query gen writes itself (search, report) answers a package shape, not a member one.
      declaration.file.startsWith(".stackra/")
    )
      continue;
    const find = (name: string | undefined): ShapeIR | undefined =>
      name === undefined
        ? undefined
        : (ir.shapes.find((shape) => shape.name === name && shape.module === module) ??
          ir.shapes.find((shape) => shape.name === name));
    const parts = (
      [
        ["input", find(declaration.handle?.input)],
        ["output", find(declaration.handle?.output)],
      ] as const
    )
      .filter((entry): entry is readonly ["input" | "output", ShapeIR] => entry[1] !== undefined)
      .map(([side, shape]) => `${side}: ${reference(context, shape.module, shape.name)}`);
    body.push(
      `/** ${declaration.kind} \`${declaration.name}\` (${declaration.file}): the schemas of its \`handle\`. */`,
      `export const ${declaration.name}$ = { ${parts.join(", ")} } as const;`,
      "",
    );
  }
  const registered = shapes.filter((shape) => shape.kind !== "config");
  if (registered.length > 0) {
    use(imports, "@stackra/validation", "registerSchemas");
    body.push(
      "/**",
      " * Links each class to its schema, for `validate`, `X.create()` and `schemaOf` (gap G1); a schema the class's own",
      " * package already registered (its shipped `X$`, STA-1284) is kept.",
      " */",
      "registerSchemas([",
      ...registered.map((shape) => `  [${shape.name}, ${shape.name}$],`),
      "], { replace: false });",
      "",
    );
  }
  const changes = ir.classes.filter(
    (declaration) =>
      declaration.kind === "change" &&
      declaration.module === module &&
      declaration.partner !== undefined,
  );
  if (changes.length > 0) {
    use(imports, "@stackra/versioning", "registerChanges");
    const pairs: string[] = [];
    for (const change of changes) {
      const subject = change.partner;
      if (subject === undefined) continue;
      use(imports, subject.from, subject.name);
      use(imports, change.importPath, change.name);
      pairs.push(`  [${subject.name}, ${change.name}],`);
    }
    body.push(
      "/** Links each subject to its change classes, for `downgrade`, `upgrade` and `resolveVersion`. */",
      "registerChanges([",
      ...pairs,
      "]);",
      "",
    );
  }
  if (shapes.length > 0) {
    for (const name of ["Assert", "Fields", "Same"])
      use(imports, "@stackra/validation", name, true);
  }
  // zod only when the file builds a schema: a file of change registrations alone needs none.
  if (/\bz\./.test(body.join("\n"))) use(imports, "zod", "z");
  const header = generatedHeader({
    from: `the shape classes of module ${module}`,
    purpose:
      `one zod schema per enum and shape class of module \`${module}\` (\`X$\`), and a type assertion per shape ` +
      "(`X$Check`) that proves the schema's output equals the class's fields.",
    boundary:
      "the module's file of `#stackra/schemas`; names are qualified by the file. Authored code never imports it: " +
      "`validate(X, raw)` and `X.create()` find a schema through the registry this file fills.",
    runtime: "isomorphic",
  });
  return [header, ...importLines(imports), "", ...body].join("\n").replace(/\n+$/, "\n");
}

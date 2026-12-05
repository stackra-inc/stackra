/**
 * Stackra file contract:
 * Purpose: `GENERATOR_INPUTS`, the checked input of each generator behind the `generate_module`, `generate_model`,
 *          `generate_action` and `generate_query` tools of the local MCP and behind `stackra make <kind>`: the member,
 *          the module, the name in the casing gen expects (a kebab-case module folder, a PascalCase model class, a
 *          `<resource>.<verb>` key of two snake_case words), the model's public-id prefix and tenancy, the fields of a
 *          model or of an input shape, `createModule` and `dryRun`. A model is tenant-owned unless `tenancy: false`
 *          says it is global by design. Names are capped at 64 characters, never a Windows device name, never a
 *          reserved field name, and never a name that would not compile (a model named like one of its own imports,
 *          a verb that is a function's own property); descriptions are one printable line.
 * Boundary: data only; each entry is the zod schema that checks a call and, as JSON Schema, the tool's `inputSchema`.
 *           A value the schema refuses never reaches the file system: `runGenerator` answers `invalid_input` first.
 * Runtime: node
 * Governing contract: ADR 0282 (decision 5: local mode); ADR 0294 (decisions 13 and 20: a module is its folder,
 *                     derived keys); STA-3294 question 7 (real generators in the dev MCP server; review H1, M2, M3, L3,
 *                     L4, L6 and L7).
 */
import { camelCase, kebabCase, snakeCase } from "@stackra/support";
import { z } from "zod";

import { RESERVED_FIELD_NAMES } from "#node/constants/reserved-field-names.constant";
import { WINDOWS_DEVICE_NAMES } from "#node/constants/windows-device-names.constant";

/** The longest name a generator takes: a member, module, model, key or field. */
const NAME_LIMIT = 64;

/** True when `name` is no Windows device name. */
const notDevice = (name: string): boolean => !WINDOWS_DEVICE_NAMES.has(name.toLowerCase());

/** The message of a device-name refusal. */
const DEVICE = "A Windows device name (con, prn, aux, nul, com1 to com9, lpt1 to lpt9)";

/** A kebab-case folder name: a member under `services/` or a module under `src/modules/` (`price-lists`). */
const KEBAB = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;

/**
 * The member: its folder name under `services/` (`example`) or that path (`services/example`). A generator writes only
 * inside this one folder.
 */
const MEMBER = z
  .string()
  .max(NAME_LIMIT + "services/".length)
  .regex(
    /^(?:services\/)?[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/,
    "A service member: its folder name under services/ (`example`) or `services/example`",
  )
  .refine((member) => notDevice(member.replace(/^services\//, "")), DEVICE)
  .describe("The service member, such as `example` or `services/example`");

/** The module: a kebab-case folder under the member's `src/modules/`; its key is the folder name in snake_case. */
const MODULE = z
  .string()
  .max(NAME_LIMIT)
  .regex(KEBAB, "A kebab-case module folder, such as `notes` or `price-lists`")
  .refine(notDevice, DEVICE)
  .describe("The module folder under src/modules/, such as `notes`");

/**
 * The class names gen keeps for its kind bases and the ones a model may not take (`kind_base_name_reserved`), the shape
 * base, and every name the generated model file imports: a model named like one would shadow what it extends or uses.
 */
const RESERVED_MODEL_NAMES = new Set([
  "Action",
  "BelongsToTenant",
  "HasPublicId",
  "Int",
  "Num",
  "Str",
  "Timestamps",
  "Event",
  "Listener",
  "Migration",
  "Model",
  "Module",
  "Permissions",
  "Policy",
  "Query",
  "Schema",
  "Service",
  "Workflow",
]);

/**
 * One printable line: no control or format character, no line or paragraph separator (so the text cannot break a
 * comment, a string or the formatter's layout), no `*` (so it cannot close a comment) and no `<` or `>` (so it adds no
 * HTML to a README).
 */
const PRINTABLE = /^[^\p{C}\p{Zl}\p{Zp}*<>]*$/u;

/** Why a description was refused. */
const PRINTABLE_MESSAGE = "One printable line without `*`, `<` or `>`";

/** One field of a model or of an input shape: its camelCase name, its type and, for a string, its longest length. */
const FIELD = z.strictObject({
  name: z
    .string()
    .max(NAME_LIMIT)
    .regex(/^[a-z][a-zA-Z0-9]*$/, "A camelCase field name, such as `title` or `dueAt`")
    // Checked on the column too: `tenantID` and `createdAT` become `tenant_id` and `created_at` (review N2).
    .refine(
      (name) =>
        !RESERVED_FIELD_NAMES.has(name) && !RESERVED_FIELD_NAMES.has(camelCase(snakeCase(name))),
      "A reserved name: a column gen or a trait adds (id, createdAt, tenantId, …), a base member, a prototype " +
        "name or a reserved word",
    )
    .describe("The camelCase field name, such as `title`"),
  type: z
    .enum(["string", "integer", "decimal", "boolean", "date"])
    .describe("string, integer, decimal (a number with a fraction), boolean or date"),
  max: z
    .number()
    .int()
    .min(1)
    .max(10_000)
    .optional()
    .describe("For a string: the longest length (default 255)"),
  optional: z.boolean().optional().describe("True when the field may be left out (default false)"),
  description: z
    .string()
    .trim()
    .min(1)
    .max(200)
    .regex(PRINTABLE, PRINTABLE_MESSAGE)
    .optional()
    .describe("One sentence for the field's doc comment"),
});

/** The fields of a shape: up to 50, each column once (`dueAt` and `dueAT` are both `due_at`). */
const FIELDS = z
  .array(FIELD)
  .max(50)
  .refine(
    (fields) => new Set(fields.map((field) => snakeCase(field.name))).size === fields.length,
    "Each field once: two names may not map to the same column (dueAt and dueAT are both due_at)",
  );

/** One sentence for the generated doc comments. */
const DESCRIPTION = z.string().trim().min(1).max(300).regex(PRINTABLE, PRINTABLE_MESSAGE);

/** True plans and diffs without writing anything or running gen. */
const DRY_RUN = z
  .boolean()
  .optional()
  .describe("True returns the file plan and diffs and writes nothing (default false)");

/**
 * The verbs a permissions class cannot take as a static (`static readonly name` is a TypeScript error on a class: a
 * function's own properties), plus `constructor` and `prototype`.
 */
const RESERVED_VERBS = new Set([
  "arguments",
  "caller",
  "constructor",
  "length",
  "name",
  "prototype",
]);

/** True when the verb of `key` can be a static of the permissions class. */
const staticVerb = (key: string): boolean => !RESERVED_VERBS.has(key.split(".")[1] ?? "");

/** True when the resource of `key` is no Windows device name (it names `access/<resource>.permissions.ts`). */
const deviceFreeResource = (key: string): boolean => notDevice(kebabCase(key.split(".")[0] ?? ""));

/** The `<resource>.<verb>` key of an action or query, two snake_case words (`note.create`, `order_line.cancel`). */
const KEY = z
  .string()
  .max(NAME_LIMIT)
  .regex(
    /^[a-z][a-z0-9]*(?:_[a-z0-9]+)*\.[a-z][a-z0-9]*(?:_[a-z0-9]+)*$/,
    "`<resource>.<verb>`, two snake_case words, such as `note.create`",
  )
  .refine(
    staticVerb,
    "A verb a permissions class cannot hold as a static (name, length, prototype, …)",
  )
  .refine(deviceFreeResource, DEVICE);

/** True when the generator may create the module folder when it is missing (default false: `module_unknown`). */
const CREATE_MODULE = z
  .boolean()
  .optional()
  .describe(
    "True creates the module (its folder and README) when it does not exist yet (default false)",
  );

/** The input of each generator, by kind. */
export const GENERATOR_INPUTS = {
  module: z.strictObject({
    member: MEMBER,
    name: MODULE.describe("The new module's kebab-case folder, such as `notes`"),
    description: DESCRIPTION.describe("One sentence: what the module is for"),
    dryRun: DRY_RUN,
  }),
  model: z.strictObject({
    member: MEMBER,
    module: MODULE,
    name: z
      .string()
      .max(NAME_LIMIT)
      .regex(/^[A-Z][a-zA-Z0-9]*$/, "A PascalCase class name, such as `Note` or `OrderLine`")
      .refine(
        (name) => !RESERVED_MODEL_NAMES.has(name),
        "The name of a kind base or of a name the model file imports",
      )
      .refine((name) => notDevice(kebabCase(name)), DEVICE)
      .describe("The PascalCase model class, such as `Note`"),
    prefix: z
      .string()
      .regex(/^[a-z]{2,6}$/, "2 to 6 lowercase letters, such as `not`")
      .describe("The public id prefix, 2 to 6 lowercase letters (`not` gives `not_…` ids)"),
    tenancy: z
      .boolean()
      .optional()
      .describe(
        "true (the default): tenant-owned through BelongsToTenant, with row-level security; false: global by " +
          "design, one table every tenant shares. A service without @stackra/tenancy gets it added to its package.json",
      ),
    createModule: CREATE_MODULE,
    fields: FIELDS.optional().describe(
      "The model's fields; the public id and timestamps come with it",
    ),
    description: DESCRIPTION.optional().describe("One sentence: what one row is"),
    dryRun: DRY_RUN,
  }),
  action: z.strictObject({
    member: MEMBER,
    module: MODULE,
    key: KEY.refine(
      (key) => !key.endsWith(".read"),
      "`read` is the queries' L0 permission; an action needs a verb of its own",
    ).describe("The written key, `<resource>.<verb>`, such as `note.create`"),
    createModule: CREATE_MODULE,
    fields: FIELDS.optional().describe(
      "The input fields; the `<resource>Id` path parameter is added when the route binds it",
    ),
    description: DESCRIPTION.optional().describe("One sentence: what the action does"),
    dryRun: DRY_RUN,
  }),
  query: z.strictObject({
    member: MEMBER,
    module: MODULE,
    key: KEY.describe("The written key, `<resource>.<verb>`, such as `note.get` or `note.list`"),
    createModule: CREATE_MODULE,
    fields: FIELDS.optional().describe(
      "The input fields; the `<resource>Id` path parameter is added for `get`",
    ),
    description: DESCRIPTION.optional().describe("One sentence: what the query answers"),
    dryRun: DRY_RUN,
  }),
};

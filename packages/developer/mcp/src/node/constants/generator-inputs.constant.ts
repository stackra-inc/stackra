/**
 * Stackra file contract:
 * Purpose: `GENERATOR_INPUTS`, the checked input of each generator behind the `generate_module`, `generate_model`,
 *          `generate_action` and `generate_query` tools of the local MCP and behind `stackra make <kind>`: the member,
 *          the module, the name in the casing gen expects (a kebab-case module folder, a PascalCase model class, a
 *          `<resource>.<verb>` key of two snake_case words), the model's public-id prefix and tenancy, the fields of a
 *          model or of an input shape, and `dryRun`.
 * Boundary: data only; each entry is the zod schema that checks a call and, as JSON Schema, the tool's `inputSchema`.
 *           A value the schema refuses never reaches the file system: `runGenerator` answers `invalid_input` first.
 * Runtime: node
 * Governing contract: ADR 0282 (decision 5: local mode); ADR 0294 (decisions 13 and 20: a module is its folder,
 *                     derived keys); STA-3294 question 7 (real generators in the dev MCP server).
 */
import { z } from "zod";

/** A kebab-case folder name: a member under `services/` or a module under `src/modules/` (`price-lists`). */
const KEBAB = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;

/**
 * The member: its folder name under `services/` (`example`) or that path (`services/example`). A generator writes only
 * inside this one folder.
 */
const MEMBER = z
  .string()
  .regex(
    /^(?:services\/)?[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/,
    "A service member: its folder name under services/ (`example`) or `services/example`",
  )
  .describe("The service member, such as `example` or `services/example`");

/** The module: a kebab-case folder under the member's `src/modules/`; its key is the folder name in snake_case. */
const MODULE = z
  .string()
  .regex(KEBAB, "A kebab-case module folder, such as `notes` or `price-lists`")
  .describe("The module folder under src/modules/, such as `notes`");

/**
 * The class names gen keeps for its kind bases and the ones a model may not take (`kind_base_name_reserved`), plus the
 * shape base: a model named like one would shadow the base it extends.
 */
const RESERVED_MODEL_NAMES = new Set([
  "Action",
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

/** One field of a model or of an input shape: its camelCase name, its type and, for a string, its longest length. */
const FIELD = z.strictObject({
  name: z
    .string()
    .regex(/^[a-z][a-zA-Z0-9]*$/, "A camelCase field name, such as `title` or `dueAt`")
    .refine((name) => name !== "id", "`id` is the public id the model already has")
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
    .regex(/^[^*\n]*$/, "One line without `*`")
    .optional()
    .describe("One sentence for the field's doc comment"),
});

/** The fields of a shape: up to 50, each name once. */
const FIELDS = z
  .array(FIELD)
  .max(50)
  .refine(
    (fields) => new Set(fields.map((field) => field.name)).size === fields.length,
    "Each field name once",
  );

/** One sentence for the generated doc comments: no line breaks and no `*`, so it cannot end a comment early. */
const DESCRIPTION = z
  .string()
  .trim()
  .min(1)
  .max(300)
  .regex(/^[^*\n]*$/, "One line without `*`");

/** True plans and diffs without writing anything or running gen. */
const DRY_RUN = z
  .boolean()
  .optional()
  .describe("True returns the file plan and diffs and writes nothing (default false)");

/** The `<resource>.<verb>` key of an action or query, two snake_case words (`note.create`, `order_line.cancel`). */
const KEY = z
  .string()
  .regex(
    /^[a-z][a-z0-9]*(?:_[a-z0-9]+)*\.[a-z][a-z0-9]*(?:_[a-z0-9]+)*$/,
    "`<resource>.<verb>`, two snake_case words, such as `note.create`",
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
      .regex(/^[A-Z][a-zA-Z0-9]*$/, "A PascalCase class name, such as `Note` or `OrderLine`")
      .refine((name) => !RESERVED_MODEL_NAMES.has(name), "The name of a kind base")
      .describe("The PascalCase model class, such as `Note`"),
    prefix: z
      .string()
      .regex(/^[a-z]{2,6}$/, "2 to 6 lowercase letters, such as `not`")
      .describe("The public id prefix, 2 to 6 lowercase letters (`not` gives `not_…` ids)"),
    tenancy: z
      .enum(["tenant", "global"])
      .optional()
      .describe(
        "tenant (BelongsToTenant, row-level security) or global; default: tenant when the member uses @stackra/tenancy",
      ),
    fields: FIELDS.optional().describe(
      "The model's fields; the public id and timestamps come with it",
    ),
    description: DESCRIPTION.optional().describe("One sentence: what one row is"),
    dryRun: DRY_RUN,
  }),
  action: z.strictObject({
    member: MEMBER,
    module: MODULE,
    key: KEY.describe("The written key, `<resource>.<verb>`, such as `note.create`"),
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
    fields: FIELDS.optional().describe(
      "The input fields; the `<resource>Id` path parameter is added for `get`",
    ),
    description: DESCRIPTION.optional().describe("One sentence: what the query answers"),
    dryRun: DRY_RUN,
  }),
};

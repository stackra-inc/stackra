/**
 * Stackra file contract:
 * Purpose: `newToolInput(kinds?)`, the zod schema of the local `new` tool's arguments (`kind`, `name`, `flags`). With
 *          the kinds `stackra new` takes (the CLI passes its own `newKinds()`, read from the command's usage), `kind` is
 *          an enum of exactly those, so `tools/list` names every kind, `app:console` and the other `app:*` kinds
 *          included, and a kind the CLI learns later is offered with no change here. Without them (a server started
 *          by something other than the CLI), `kind` is any non-empty word that is not a flag, and the CLI's own usage
 *          check refuses an unknown kind when the command runs.
 * Boundary: pure; it builds a schema and runs nothing. It never copies the CLI's kind list or a pattern of it: the
 *           list comes in as data (STA-3659).
 * Runtime: node
 * Governing contract: ADR 0282 (decision 3: `stackra new` runs every scaffold; decision 5: local mode); STA-3659.
 */
import { z } from "zod";

/** A member or feature name: lower-case kebab-case, so a name is never read as a flag. */
const NAME = z.string().regex(/^[a-z][a-z0-9-]*$/, "A lower-case kebab-case name");

/**
 * The `kind` schema without the CLI's list: any non-empty value that is not a flag. The CLI checks the kind itself,
 * so this only keeps a flag out of the kind's place on the command line.
 */
const ANY_KIND = z
  .string()
  .min(1)
  .refine((kind) => !kind.startsWith("-") && !/\s/.test(kind), "A kind, never a flag");

/** The shape of the `new` tool's arguments: `kind` is an enum or the open form, both read as a string. */
type NewToolShape = {
  kind: z.ZodType<string>;
  name: z.ZodString;
  flags: z.ZodOptional<z.ZodArray<z.ZodString>>;
};

/**
 * The arguments schema of the `new` tool.
 *
 * @param kinds - every kind `stackra new` takes, in the CLI's order; absent or empty for the open form.
 * @example
 * newToolInput(["service", "app:console"]).parse({ kind: "app:console", name: "admin" }); // passes
 * newToolInput(["service"]).safeParse({ kind: "app:web", name: "site" }).success; // false
 */
export function newToolInput(kinds?: readonly string[]): z.ZodObject<NewToolShape, z.core.$strict> {
  const [first, ...rest] = [...new Set(kinds ?? [])];
  // `z.enum` needs at least one value; an empty list falls back to the open form rather than refusing every kind.
  const kind: z.ZodType<string> = first === undefined ? ANY_KIND : z.enum([first, ...rest]);
  return z.strictObject({
    kind: kind.describe(
      "What to create, such as `service`, `package`, `app:console` or `action` (the kinds `stackra new` takes)",
    ),
    name: NAME.describe("Its kebab-case name"),
    flags: z
      .array(z.string())
      .optional()
      .describe('Further CLI flags, such as ["--category", "data"]'),
  });
}

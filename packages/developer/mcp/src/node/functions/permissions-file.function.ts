/**
 * Stackra file contract:
 * Purpose: `permissionsFile(resource)`, the `access/<resource>.permissions.ts` the action and query generators write
 *          when the resource has no permissions class yet: `read` (L0) for its queries, `create`, `update` and
 *          `delete` (L2), and the action's own verb (L2) when it is none of those. Gen derives each permission key
 *          from the module, the class name minus `Permissions` and the static, so a query finds `read` and an action
 *          the static named after its verb (no `permission_unknown`).
 * Boundary: pure; an existing permissions class is never rewritten: the generators keep it, and refuse when it lacks
 *           the static a call needs, naming the line to add.
 * Runtime: node
 * Governing contract: ADR 0294 (decision 20: permission keys); ADR 0099 (risk is on the permission); ADR 0208
 *                     (names); STA-3294 question 7.
 */
import { pascalCase, snakeCase } from "@stackra/support";

import { contractHeader } from "#node/functions/contract-header.function";
import { fieldWords } from "#node/functions/field-words.function";

/** The statics every new permissions class starts with, their risk and their doc comment. */
const STANDARD = [
  ["read", "L0", "Read {r} records, one or a page."],
  ["create", "L2", "Add a {r} record."],
  ["update", "L2", "Change a {r} record."],
  ["delete", "L2", "Delete a {r} record for good."],
] as const;

/**
 * The text of a new permissions class.
 *
 * @param resource - the module folder, the resource (the key's first word, snake_case) and the action's verb, if any.
 * @example
 * permissionsFile({ folder: "notes", resource: "note", verb: "archive" }); // statics read, create, update, delete, archive
 */
export function permissionsFile(resource: {
  readonly folder: string;
  readonly resource: string;
  readonly verb?: string;
}): string {
  const module = snakeCase(resource.folder);
  const words = fieldWords(resource.resource);
  const statics: (readonly [string, string, string])[] = STANDARD.map(([name, risk, doc]) => [
    name,
    risk,
    doc.replace("{r}", words),
  ]);
  if (resource.verb !== undefined && !statics.some(([name]) => name === resource.verb))
    statics.push([resource.verb, "L2", `Run \`${resource.verb}\` on a ${words} record.`]);
  const className = `${pascalCase(resource.resource)}Permissions`;
  return [
    contractHeader({
      purpose:
        `\`${className}\`, the permissions of \`${resource.resource}\` in the ${module} module: ` +
        `\`${module}.${resource.resource}.<verb>\`, each with its risk.`,
      boundary:
        "statics only; the value is the risk. Keys and labels are derived from the module, the class (minus " +
        "`Permissions`) and the static: every query of the resource takes `read`, and each action takes the static " +
        "named after its verb. Raise a risk here, never on the action.",
      runtime: "isomorphic",
      contract:
        "ADR 0294 (decision 20); ADR 0208 (names); ADR 0099 (risk). Written by `stackra make`.",
    }),
    'import { Permission, Permissions } from "@stackra/iam";',
    "",
    `/** Read by the ${words} actions and queries. */`,
    `export class ${className} extends Permissions {`,
    statics
      .map(
        ([name, risk, doc]) => `  /** ${doc} */\n  static readonly ${name} = Permission.${risk};`,
      )
      .join("\n\n"),
    "}",
    "",
  ].join("\n");
}

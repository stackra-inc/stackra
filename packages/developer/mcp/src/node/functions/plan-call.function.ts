/**
 * Stackra file contract:
 * Purpose: `planCall(kind, member, input, tableName)`, the plan of `generate_action` and `generate_query` for the key
 *          `<resource>.<verb>`: the call file (`actions/<verb>-<resource>.action.ts` or
 *          `queries/<verb>-<resource>.query.ts`, class `<Verb><Resource>Action` or `…Query` as gen derives it from the
 *          file name), its input and output shapes in `schemas/`, and the resource's permissions class: created with
 *          the standard statics when missing, kept when it already holds the static the call needs (`read` for a
 *          query, the verb for an action), and refused (`permission_missing`, with the line to add) when it lacks it.
 *          The input gets the `<resource>Id` route parameter for `get`, `update` and `delete`, typed with the prefix of
 *          the resource's model when the module has one.
 *          A missing module is created only with `createModule`, else refused (`module_unknown`).
 * Boundary: reads the member config (its area), the resource's model and its permissions class (comments and strings
 *           left out, `hasPermissionStatic`); writes nothing.
 * Runtime: node
 * Governing contract: ADR 0294 (decisions 20 and 21); ADR 0098; ADR 0099; STA-3294 question 7.
 */
import { join } from "node:path";

import { camelCase, kebabCase, pascalCase, snakeCase } from "@stackra/support";

import { callFile } from "#node/functions/call-file.function";
import { callRoute } from "#node/functions/call-route.function";
import { fieldWords } from "#node/functions/field-words.function";
import { hasPermissionStatic } from "#node/functions/has-permission-static.function";
import { memberNotes } from "#node/functions/member-notes.function";
import { permissionsFile } from "#node/functions/permissions-file.function";
import { planModuleFolder } from "#node/functions/plan-module-folder.function";
import { readMemberText } from "#node/functions/read-member-text.function";
import { sentence } from "#node/functions/sentence.function";
import { shapeFile } from "#node/functions/shape-file.function";
import type { GeneratedFile } from "#node/types/generated-file.type";
import type { GeneratorInput } from "#node/types/generator-input.type";
import type { GeneratorMember } from "#node/types/generator-member.type";
import type { GeneratorPlan } from "#node/types/generator-plan.type";

/** The default doc sentence of a call, by verb; `{r}` is the resource in words. */
const DOCS: Readonly<Record<string, string>> = {
  "action:create": "Adds a {r}.",
  "action:update": "Changes a {r}.",
  "action:delete": "Deletes a {r} for good.",
  "query:get": "Reads one {r}.",
  "query:list": "Lists {r} records, one page at a time.",
};

/**
 * The call's plan.
 *
 * @param kind - `action` or `query`.
 * @param member - the resolved member.
 * @param input - the checked input.
 * @param tableName - gen's `tableName`, for the route's plural; the doc line names no route without it.
 * @example
 * planCall("query", member, { member: "example", module: "notes", key: "note.get" }, tableName);
 */
export function planCall(
  kind: "action" | "query",
  member: GeneratorMember,
  input: GeneratorInput<"action" | "query">,
  tableName: ((module: string, className: string) => string) | undefined,
): GeneratorPlan {
  const [resource = "", verb = ""] = input.key.split(".");
  const module = snakeCase(input.module);
  const folder = `src/modules/${input.module}`;
  const identity = `${module}.${input.key}@1`;
  const permissionStatic = kind === "query" ? "read" : verb;
  const permissionsPath = `${folder}/access/${kebabCase(resource)}.permissions.ts`;
  const permissionsClass = `${pascalCase(resource)}Permissions`;

  const moduleFolder = planModuleFolder(member, input.module, input.createModule === true);
  if ("refusal" in moduleFolder) return moduleFolder;
  const existing = readMemberText(join(member.root, permissionsPath));
  if (existing === "link")
    return {
      refusal: {
        code: "path_escape",
        message: `${permissionsPath} is a symbolic link; a generator never reads or keeps a file through a link.`,
        fix: "Replace the link with the permissions class itself.",
      },
    };
  if (existing !== undefined && !hasPermissionStatic(existing, permissionStatic))
    return {
      refusal: {
        code: "permission_missing",
        message: `${permissionsClass} in ${permissionsPath} has no \`${permissionStatic}\` static, the permission \`${module}.${resource}.${permissionStatic}\` this ${kind} resolves to.`,
        fix: `Add \`static readonly ${permissionStatic} = Permission.${kind === "query" ? "L0" : "L2"};\` to ${permissionsClass}, then call again.`,
      },
    };

  const idName = `${camelCase(resource)}Id`;
  const fields = (input.fields ?? []).filter((field) => field.name !== idName);
  const bindsId =
    (kind === "query" && verb === "get") ||
    (kind === "action" && (verb === "update" || verb === "delete")) ||
    (input.fields ?? []).some((field) => field.name === idName);
  const model = readMemberText(
    join(member.root, folder, "models", `${kebabCase(resource)}.model.ts`),
  );
  const prefix =
    model === undefined || model === "link"
      ? undefined
      : /HasPublicId\("([a-z]{2,6})"\)/.exec(model)?.[1];
  const config = readMemberText(join(member.root, "stackra.config.ts")) ?? "";
  const area = /ApiArea\.(\w+)/.exec(config)?.[1]?.toLowerCase() ?? "app";
  const qualified = tableName?.(module, pascalCase(resource));
  const plural = qualified?.slice(qualified.indexOf(".") + 1);
  const route =
    plural === undefined
      ? undefined
      : callRoute({
          kind,
          area,
          plural,
          resource,
          verb,
          hasId: bindsId,
        });

  // A list reads as the plural (`ListNotesQuery` in `list-notes.query.ts`) when gen's naming gives it.
  const noun = verb === "list" && plural !== undefined ? plural : resource;
  const base = `${pascalCase(verb)}${pascalCase(noun)}`;
  const stem = `${kebabCase(verb)}-${kebabCase(noun)}`;
  const words = fieldWords(resource);
  const doc = sentence(
    input.description ??
      (
        DOCS[`${kind}:${verb}`] ??
        (kind === "action" ? "Runs `{verb}` on a {r}." : "Answers `{verb}` about {r} records.")
      )
        .replace("{r}", words)
        .replace("{verb}", verb),
  );
  const inputName = `${base}Input`;
  const outputName = `${base}Output`;
  const files: GeneratedFile[] = [
    ...moduleFolder.files,
    {
      path: `${folder}/${kind === "action" ? "actions" : "queries"}/${stem}.${kind}.ts`,
      status: "create",
      content: callFile({
        kind,
        folder: input.module,
        name: `${base}${kind === "action" ? "Action" : "Query"}`,
        input: inputName,
        output: outputName,
        inputFile: `${stem}-input.schema`,
        outputFile: `${stem}-output.schema`,
        key: input.key,
        identity,
        ...(route === undefined ? {} : { route }),
        permission: `${permissionsClass}.${permissionStatic}`,
        doc,
      }),
    },
    {
      path: `${folder}/schemas/${stem}-input.schema.ts`,
      status: "create",
      content: shapeFile({
        name: inputName,
        role: "input",
        identity,
        ...(bindsId ? { id: { name: idName, ...(prefix === undefined ? {} : { prefix }) } } : {}),
        fields,
        doc: `The input of \`${identity}\`.`,
      }),
    },
    {
      path: `${folder}/schemas/${stem}-output.schema.ts`,
      status: "create",
      content: shapeFile({
        name: outputName,
        role: "output",
        identity,
        fields: [],
        doc: `What \`${identity}\` answers.`,
      }),
    },
    existing === undefined
      ? {
          path: permissionsPath,
          status: "create",
          content: permissionsFile({
            folder: input.module,
            resource,
            ...(kind === "action" ? { verb } : {}),
          }),
        }
      : { path: permissionsPath, status: "keep", content: "" },
  ];
  return {
    files,
    notes: memberNotes(
      member,
      // zod: gen compiles the shapes into `.stackra/gen/schemas/`, which imports it.
      ["@stackra/actions", "@stackra/contracts", "@stackra/iam", "@stackra/validation", "zod"],
      true,
    ),
  };
}

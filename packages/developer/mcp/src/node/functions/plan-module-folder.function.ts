/**
 * Stackra file contract:
 * Purpose: `planModuleFolder(member, module, createModule)`, what a model, action or query call needs of its module
 *          folder: nothing when `src/modules/<module>/` exists (a link is left to `checkGeneratedPaths`, which refuses
 *          it); the module's README to create when it is missing and the call says `createModule`; and otherwise
 *          `module_unknown`, naming the modules the member has, so a typo never starts a second module.
 * Boundary: reads the member's `src/modules/` listing only.
 * Runtime: node
 * Governing contract: ADR 0294 (decision 13: a module is its folder); STA-3294 question 7 (review M3).
 */
import { lstatSync, readdirSync } from "node:fs";
import { join } from "node:path";

import { fieldWords } from "#node/functions/field-words.function";
import { moduleReadme } from "#node/functions/module-readme.function";
import type { GeneratedFile } from "#node/types/generated-file.type";
import type { GeneratorMember } from "#node/types/generator-member.type";
import type { GeneratorRefusal } from "#node/types/generator-refusal.type";

/**
 * Plans the module folder a call writes into.
 *
 * @param member - the resolved member.
 * @param module - the module folder name.
 * @param createModule - true when the call may create a missing module.
 * @example
 * planModuleFolder(member, "notes", false); // { files: [] } when src/modules/notes exists
 */
export function planModuleFolder(
  member: GeneratorMember,
  module: string,
  createModule: boolean,
): { readonly files: readonly GeneratedFile[] } | { readonly refusal: GeneratorRefusal } {
  const modules = join(member.root, "src", "modules");
  if (lstatSync(join(modules, module), { throwIfNoEntry: false }) !== undefined)
    return { files: [] };
  if (createModule)
    return {
      files: [
        {
          path: `src/modules/${module}/README.md`,
          status: "create",
          content: moduleReadme({
            member: member.key,
            folder: module,
            description: `The ${fieldWords(module)} module of the ${member.key} service.`,
          }),
        },
      ],
    };
  const known = lstatSync(modules, { throwIfNoEntry: false })?.isDirectory()
    ? readdirSync(modules, { withFileTypes: true })
        .filter((entry) => entry.isDirectory() && /^[a-z]/.test(entry.name))
        .map((entry) => entry.name)
        .toSorted()
    : [];
  return {
    refusal: {
      code: "module_unknown",
      message:
        `${member.path} has no module src/modules/${module}/` +
        (known.length > 0 ? `; its modules: ${known.join(", ")}.` : "; it has no module yet."),
      fix: "Name an existing module, create it first with generate_module, or pass createModule (--create-module).",
    },
  };
}

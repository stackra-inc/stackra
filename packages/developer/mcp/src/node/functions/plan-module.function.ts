/**
 * Stackra file contract:
 * Purpose: `planModule(member, input)`, the plan of `generate_module`: the module folder `src/modules/<name>/` with its
 *          `README.md`, the module's one file until its first model or action. Gen derives the module, its key and its
 *          wiring from the folder, so no module class is written (a module file that states nothing is refused as
 *          `empty_module`).
 * Boundary: pure; the existing folder is caught by `checkGeneratedPaths` (`file_exists` on its README), so a module is
 *           never generated twice.
 * Runtime: node
 * Governing contract: ADR 0294 (decision 13: a module is its folder); STA-3294 question 7.
 */
import { moduleReadme } from "#node/functions/module-readme.function";
import type { GeneratorInput } from "#node/types/generator-input.type";
import type { GeneratorMember } from "#node/types/generator-member.type";
import type { GeneratorPlan } from "#node/types/generator-plan.type";

/**
 * The module's plan.
 *
 * @param member - the resolved member.
 * @param input - the checked input.
 * @example
 * planModule(member, { member: "example", name: "notes", description: "Notes." }); // { files: [README.md], notes: [] }
 */
export function planModule(
  member: GeneratorMember,
  input: GeneratorInput<"module">,
): GeneratorPlan {
  return {
    files: [
      {
        path: `src/modules/${input.name}/README.md`,
        status: "create",
        content: moduleReadme({
          member: member.key,
          folder: input.name,
          description: input.description,
        }),
      },
    ],
    notes: [],
  };
}

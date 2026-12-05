/**
 * Stackra file contract:
 * Purpose: `runGenerator(kind, input, options)`, one generator call, the shared implementation of the
 *          `generate_module`, `generate_model`, `generate_action` and `generate_query` tools of `stackra mcp` and of
 *          `stackra make <kind>`: checks the input (`invalid_input`), resolves the service member, plans the files,
 *          checks every path (no link, no escape, no existing file), and then either answers the plan with a diff per
 *          file (`dryRun`) or writes the files and runs `stackra gen` over the member, answering gen's exit code, its
 *          output and each code it printed explained from the published refusal catalogue.
 * Boundary: every refusal is decided before the first write, so a refused call leaves the repository as it was. Writes
 *           only inside the named member, only new files, never through a link; gen then writes what it writes. Never
 *           throws for a bad call: every failure is a result with `ok: false`.
 * Runtime: node
 * Governing contract: ADR 0282 (decision 5: local mode, the same gates as the CLI); ADR 0294; STA-3294 questions 7
 *                     (real generators) and 8 (the refusal catalogue).
 */
import { z } from "zod";

import { GENERATOR_INPUTS } from "#node/constants/generator-inputs.constant";
import { checkGeneratedPaths } from "#node/functions/check-generated-paths.function";
import { creationDiff } from "#node/functions/creation-diff.function";
import { explainRefusal } from "#node/functions/explain-refusal.function";
import { genCodes } from "#node/functions/gen-codes.function";
import { planCall } from "#node/functions/plan-call.function";
import { planModel } from "#node/functions/plan-model.function";
import { planModule } from "#node/functions/plan-module.function";
import { resolveGeneratorMember } from "#node/functions/resolve-generator-member.function";
import { spawnStackra } from "#node/functions/spawn-stackra.function";
import { writeGeneratedFiles } from "#node/functions/write-generated-files.function";
import type { GeneratorInput } from "#node/types/generator-input.type";
import type { GeneratorKind } from "#node/types/generator-kind.type";
import type { GeneratorOptions } from "#node/types/generator-options.type";
import type { GeneratorPlan } from "#node/types/generator-plan.type";
import type { GeneratorRefusal } from "#node/types/generator-refusal.type";
import type { GeneratorResult } from "#node/types/generator-result.type";

/** The most gen output one result carries; the tail is kept, where the refusals are. */
const OUTPUT_LIMIT = 20_000;

/** A refused call's result. */
const refused = (
  kind: GeneratorKind,
  member: string,
  dryRun: boolean,
  refusal: GeneratorRefusal,
): GeneratorResult => ({ ok: false, kind, member, dryRun, files: [], notes: [], refusal });

/**
 * Runs one generator.
 *
 * @param kind - what to generate.
 * @param input - the call's arguments, checked here against `GENERATOR_INPUTS[kind]`.
 * @param options - the repository root, gen's table naming, the gen runner and the refusal catalogue.
 * @example
 * const result = await runGenerator("model", { member: "example", module: "notes", name: "Note", prefix: "not" }, { tableName });
 */
export async function runGenerator(
  kind: GeneratorKind,
  input: unknown,
  options: GeneratorOptions = {},
): Promise<GeneratorResult> {
  const root = options.root ?? process.cwd();
  const parsed = GENERATOR_INPUTS[kind].safeParse(input ?? {});
  const given = (input as { member?: unknown } | null | undefined)?.member;
  if (!parsed.success)
    return refused(kind, typeof given === "string" ? given : "", false, {
      code: "invalid_input",
      message: z.prettifyError(parsed.error),
      fix: "Correct the named arguments: names in the casing gen expects (see the tool's input schema).",
    });
  const data = parsed.data;
  const dryRun = data.dryRun === true;
  const member = resolveGeneratorMember(root, data.member);
  if ("refusal" in member) return refused(kind, data.member, dryRun, member.refusal);

  let plan: GeneratorPlan;
  if (kind === "module") plan = planModule(member, data as GeneratorInput<"module">);
  else if (kind === "model")
    plan = planModel(member, data as GeneratorInput<"model">, options.tableName);
  else plan = planCall(kind, member, data as GeneratorInput<"action">, options.tableName);
  if ("refusal" in plan) return refused(kind, data.member, dryRun, plan.refusal);

  const blocked = checkGeneratedPaths(member.root, plan.files);
  if (blocked !== undefined) return refused(kind, data.member, dryRun, blocked);
  const base = { kind, member: data.member, dryRun, notes: plan.notes };
  if (dryRun)
    return {
      ok: true,
      ...base,
      files: plan.files.map((file) =>
        file.status === "create"
          ? { ...file, diff: creationDiff(`${member.path}/${file.path}`, file.content) }
          : file,
      ),
    };

  try {
    writeGeneratedFiles(member.root, plan.files);
  } catch (error) {
    return refused(kind, data.member, dryRun, {
      code: "write_failed",
      message: `A file could not be written: ${(error as Error).message}. The files before it were written.`,
      fix: "Something changed the member during the call; check `git status`, then call again.",
    });
  }
  const gen = options.gen ?? ((memberRoot: string) => spawnStackra(memberRoot)(["gen"]));
  const { exitCode, output } = await gen(member.root);
  const cut = output.length - OUTPUT_LIMIT;
  return {
    ok: exitCode === 0,
    ...base,
    files: plan.files,
    gen: {
      exitCode,
      output:
        cut > 0 ? `… (${cut} earlier characters cut)\n${output.slice(-OUTPUT_LIMIT)}` : output,
      codes: genCodes(output).map((code) => ({
        code,
        explanation: explainRefusal(options.refusals ?? [], code).text,
      })),
    },
  };
}

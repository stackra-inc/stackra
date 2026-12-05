/**
 * Stackra file contract:
 * Purpose: `generatorText(result)`, a generator's result as the text an assistant or a person reads: one line for the
 *          outcome, one per planned file (`create` or `keep`, from the repository root), the notes, the refusal with
 *          its fix, the diffs of a dry run, and after a write the gen run (`$ stackra gen`, its output, its exit code)
 *          followed by the catalogue's explanation of each code it printed.
 * Boundary: pure. The MCP tools send it as the text content beside the result as structured content; `stackra make`
 *           prints it.
 * Runtime: node
 * Governing contract: STA-3294 questions 7 and 8.
 */
import type { GeneratorResult } from "#node/types/generator-result.type";

/**
 * The text, ending with a newline.
 *
 * @param result - the generator's result.
 * @example
 * generatorText(result); // "generate_model example: written, gen passed\ncreate services/example/…"
 */
export function generatorText(result: GeneratorResult): string {
  // The generators write only into `services/<name>`, so the member's path follows from its name.
  const memberPath = result.member.startsWith("services/")
    ? result.member
    : `services/${result.member}`;
  const outcome =
    result.refusal !== undefined
      ? `refused (${result.refusal.code})`
      : result.dryRun
        ? "dry run, nothing written"
        : result.ok
          ? "written, gen passed"
          : "written, gen did not pass";
  const lines = [
    `generate_${result.kind} ${result.member || "?"}: ${outcome}`,
    ...result.files.map((file) => `${file.status.padEnd(6)} ${memberPath}/${file.path}`),
    ...result.notes.map((note) => `note: ${note}`),
  ];
  if (result.refusal !== undefined)
    lines.push(result.refusal.message, `fix: ${result.refusal.fix}`);
  for (const file of result.files) if (file.diff !== undefined) lines.push("", file.diff.trimEnd());
  if (result.gen !== undefined) {
    lines.push(
      "",
      `$ stackra gen (${memberPath})`,
      result.gen.output.trimEnd(),
      `exit ${result.gen.exitCode}`,
    );
    for (const { explanation } of result.gen.codes) lines.push("", explanation);
  }
  return `${lines.join("\n")}\n`;
}

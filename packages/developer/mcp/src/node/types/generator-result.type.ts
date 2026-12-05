/**
 * Stackra file contract:
 * Purpose: `GeneratorResult`, what one generator call answers: whether it passed, the kind, member and dry-run flag,
 *          the file plan (created and kept files, with diffs in a dry run), notes on what the member still needs (a
 *          dependency or import alias the generated files use), the refusal when nothing was written, and the
 *          `stackra gen` run after the writes.
 * Boundary: type only; the MCP tools return it as their structured content and `stackra make --json` as its data.
 * Runtime: node
 * Governing contract: STA-3294 question 7.
 */
import type { GeneratedFile } from "#node/types/generated-file.type";
import type { GeneratorGenResult } from "#node/types/generator-gen-result.type";
import type { GeneratorKind } from "#node/types/generator-kind.type";
import type { GeneratorRefusal } from "#node/types/generator-refusal.type";

/** The answer of one generator call. */
export type GeneratorResult = {
  /** True when nothing was refused and, after a write, gen passed. */
  readonly ok: boolean;

  /** What was generated. */
  readonly kind: GeneratorKind;

  /** The member as given (`example`), or an empty string when the input was refused before it was read. */
  readonly member: string;

  /** True when the call only planned. */
  readonly dryRun: boolean;

  /** The planned files; empty when the call was refused. */
  readonly files: readonly GeneratedFile[];

  /** What the member still needs for the generated files, such as a missing dependency; never blocks a write. */
  readonly notes: readonly string[];

  /** Why nothing was written, when the call was refused. */
  readonly refusal?: GeneratorRefusal;

  /** The gen run after the writes; absent in a dry run and after a refusal. */
  readonly gen?: GeneratorGenResult;
};

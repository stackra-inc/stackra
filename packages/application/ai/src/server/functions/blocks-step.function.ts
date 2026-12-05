/**
 * Stackra file contract:
 * Purpose: `blocksStep(options)`, the encoder step for a run's answer document: it keeps every tool output the run
 *          streams, and turns the run's one `data-blocks` part into a checked one: the draft's shape, the
 *          configuration's top-level limit, every reference resolved from those outputs (record ids become handles,
 *          and the outputs the client sees carry handles, never record ids),
 *          then `checkAnswer` through the bound `AnswerValidator` with the allowed keys. A document that fails any
 *          check, a second document in the same run, or any document with no validator bound is never sent: a
 *          `data-run-event` of kind `blocks_refused` with the problem codes takes its place.
 * Boundary: one step per run. The run event carries codes and a count, never a prop's value. The step reads what the
 *           run streamed; it never calls a tool or a model.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 22 and 28, amendment of 2026-12-05: fail closed); ADR 0110 (decision 4).
 */
import type { UIMessageChunk } from "ai";

import { checkAnswer } from "#contracts/functions/check-answer.function";
import type { AnswerProblem } from "#contracts/types/answer-problem.type";
import { BLOCKS_PART_SCHEMA } from "#contracts/wire/blocks-part-schema.constant";
import type { BlocksPart } from "#contracts/wire/blocks-part.type";
import { PUBLIC_ID_PATTERN } from "#server/constants/public-id-pattern.constant";
import { resolveBlocks } from "#server/functions/resolve-blocks.function";
import type { BlocksStepOptions } from "#server/types/blocks-step-options.type";
import type { ChunkStep } from "#server/types/chunk-step.type";

/**
 * A step checking one run's answer document.
 *
 * @example
 * const step = blocksStep({ runId, validator, allowed: config.public.blocks.allowed, perAnswer: 6, handles, now });
 */
export function blocksStep(options: BlocksStepOptions): ChunkStep {
  const outputs = new Map<string, unknown>();
  let hasSent = false;
  const refused = (problems: readonly AnswerProblem[]): UIMessageChunk[] => [
    {
      type: "data-run-event",
      data: {
        runId: options.runId,
        kind: "blocks_refused",
        at: options.now().toISOString(),
        data: {
          problems: problems.length,
          codes: [...new Set(problems.map((problem) => problem.code))].slice(0, 10),
        },
      },
    },
  ];
  return {
    transform(chunk) {
      if (chunk.type === "tool-output-available") {
        outputs.set(chunk.toolCallId, chunk.output);
        // Each record the run read for the person gets its handle, in the order the run met it.
        // The client sees the output with each record id replaced by its handle; the raw output stays here, for the
        // references the answer document resolves.
        const raw = JSON.stringify(chunk.output ?? null);
        const shown = raw.replaceAll(
          PUBLIC_ID_PATTERN,
          (id) => options.handles.handleFor(id) ?? "[id]",
        );
        return [{ ...chunk, output: JSON.parse(shown) as unknown }];
      }
      if (chunk.type !== "data-blocks") return [chunk];
      if (hasSent) return refused([{ path: "", code: "one_document_per_answer" }]);
      const draft = BLOCKS_PART_SCHEMA.safeParse(chunk.data);
      if (!draft.success) return refused([{ path: "", code: "invalid_document" }]);
      if (draft.data.blocks.length > options.perAnswer)
        return refused([{ path: "", code: "too_many_blocks" }]);
      const resolved = resolveBlocks(draft.data as BlocksPart, outputs, options.handles);
      if (resolved.problems.length > 0) return refused(resolved.problems);
      const problems = checkAnswer(resolved.part, options.validator, options.allowed);
      if (problems.length > 0) return refused(problems);
      hasSent = true;
      return [{ ...chunk, data: resolved.part }];
    },
  };
}

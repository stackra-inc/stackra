/**
 * Stackra file contract:
 * Purpose: `askLimitStep(limits, asked)`, the encoder step for the `ask_user` limits of the effective configuration:
 *          a run's `data-ask` parts beyond `maxPerTurn`, or with more options than `maxOptions`, are dropped; each ask
 *          that passes is recorded in `asked`; a dropped ask becomes an `ask_dropped` run event, so a later `reply` names an ask the server really put.
 * Boundary: one step per run (it counts that run's asks). Pure apart from `asked`, which the caller owns per thread.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 10, 11 and 28: the step and `ask_user` limits).
 */
import type { UIMessageChunk } from "ai";

import type { ChunkStep } from "#server/types/chunk-step.type";

/** The `tools.askUser` limits the step reads. */
interface AskLimits {
  /** The most asks one turn may put. */
  readonly maxPerTurn: number;
  /** The most options one ask may offer. */
  readonly maxOptions: number;
}

/**
 * A step enforcing `limits` for one run.
 *
 * @example
 * const step = askLimitStep(config.server.tools.askUser, openAsks, runId, () => clock.now());
 */
export function askLimitStep(
  limits: AskLimits,
  asked: Set<string>,
  runId: string,
  now: () => Date,
): ChunkStep {
  let count = 0;
  return {
    transform(chunk: UIMessageChunk) {
      if (chunk.type !== "data-ask") return [chunk];
      const data = chunk.data as { readonly askId?: unknown; readonly options?: unknown };
      const options = Array.isArray(data.options) ? data.options.length : 0;
      // A dropped ask is said, never silent: the person sees that a question was not shown.
      if (count >= limits.maxPerTurn || options > limits.maxOptions)
        return [
          {
            type: "data-run-event",
            data: { runId, kind: "ask_dropped", at: now().toISOString() },
          },
        ];
      count += 1;
      if (typeof data.askId === "string") asked.add(data.askId);
      return [chunk];
    },
  };
}

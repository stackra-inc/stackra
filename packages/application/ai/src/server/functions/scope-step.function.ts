/**
 * Stackra file contract:
 * Purpose: `scopeStep(load)`, the encoder step that puts the scope line under an answer: it holds the run's `finish`
 *          chunk, loads the scope (`scopeOf` over what the run recorded by then) and sends a `data-scope` part right
 *          before it; an empty scope sends none.
 * Boundary: one step per run; a run that never finishes (aborted) gets no scope line, its `state` says how it ended.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decision 10: `data-scope`); the approved kit plan, section 7.2 (C3).
 */
import type { ScopePart } from "#contracts/wire/scope-part.type";
import type { ChunkStep } from "#server/types/chunk-step.type";

/**
 * A step adding the scope line before the run's `finish`.
 *
 * @example
 * const step = scopeStep(async () => scopeOf(await runs.toolCalls(runId), await runs.approvals(runId), label));
 */
export function scopeStep(load: () => Promise<ScopePart>): ChunkStep {
  return {
    async transform(chunk) {
      if (chunk.type !== "finish") return [chunk];
      const scope = await load().catch(() => undefined);
      if (
        scope === undefined ||
        scope.checked.length + scope.notChecked.length + scope.changed.length === 0
      )
        return [chunk];
      return [{ type: "data-scope", data: scope }, chunk];
    },
  };
}

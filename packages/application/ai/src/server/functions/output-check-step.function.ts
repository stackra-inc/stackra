/**
 * Stackra file contract:
 * Purpose: `outputCheckStep(options)`, the encoder step for the configured output checks of a run's text:
 *          `foreign_ids` hides every record id the run did not read for the person (not in its tool outputs, not on the
 *          page), `special_words` hides the market pack's words; with either check on, a text part's deltas are held
 *          until its end, so an id or word split across deltas is still found, and the checked text goes out as one
 *          delta. A tool call's arguments (its `tool-input-available`; the raw input deltas are dropped) and error
 *          texts get the same checks. Hidden reasoning (`models.reasoning: hidden`) is dropped.
 * Boundary: one step per run. `pii` is the runtime's guardrail layers' (`AgentRuntime` runs them on the settled
 *           answer); this step adds no second PII pass. A hidden id becomes `[id]`, a hidden word `[…]`; nothing is
 *           logged. Tool outputs are read only to learn the ids the person may see.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decision 28); the approved kit plan, section 4.3, rule 4 (no foreign ids).
 */
import type { UIMessageChunk } from "ai";

import { PUBLIC_ID_PATTERN } from "#server/constants/public-id-pattern.constant";
import type { ChunkStep } from "#server/types/chunk-step.type";
import type { OutputCheckOptions } from "#server/types/output-check-options.type";

/** `text` with every regular-expression special character escaped. */
const escaped = (text: string): string => text.replaceAll(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * A step checking one run's text.
 *
 * @example
 * const step = outputCheckStep({ checks: ["foreign_ids"], specialWords: [], knownIds, hideReasoning: true });
 */
export function outputCheckStep(options: OutputCheckOptions): ChunkStep {
  const checksIds = options.checks.includes("foreign_ids");
  const checksWords = options.checks.includes("special_words") && options.specialWords.length > 0;
  const words = checksWords
    ? new RegExp(`\\b(?:${options.specialWords.map(escaped).join("|")})\\b`, "giu")
    : undefined;
  const seen = new Set(options.knownIds);
  const held = new Map<string, string>();

  const clean = (text: string): string => {
    let out = text;
    if (checksIds)
      out = out.replaceAll(PUBLIC_ID_PATTERN, (id) => (seen.has(id.toLowerCase()) ? id : "[id]"));
    if (words !== undefined) out = out.replaceAll(words, "[…]");
    return out;
  };
  const release = (id: string): UIMessageChunk[] => {
    const text = held.get(id);
    held.delete(id);
    return text === undefined || text === ""
      ? []
      : [{ type: "text-delta", id, delta: clean(text) }];
  };

  return {
    transform(chunk) {
      if (options.hideReasoning && chunk.type.startsWith("reasoning-")) return [];
      if (chunk.type === "tool-output-available") {
        for (const id of JSON.stringify(chunk.output ?? null).match(PUBLIC_ID_PATTERN) ?? [])
          seen.add(id.toLowerCase());
        return [chunk];
      }
      if (!checksIds && !checksWords) return [chunk];
      // What the model wrote outside text (tool arguments) and error texts get the same checks.
      if (chunk.type === "tool-input-available")
        return [
          { ...chunk, input: JSON.parse(clean(JSON.stringify(chunk.input ?? null))) as unknown },
        ];
      if (chunk.type === "error" || chunk.type === "tool-output-error")
        return [{ ...chunk, errorText: clean(chunk.errorText) }];
      if (chunk.type === "tool-input-delta") return [];
      if (chunk.type === "text-start") {
        held.set(chunk.id, "");
        return [chunk];
      }
      if (chunk.type === "text-delta") {
        held.set(chunk.id, (held.get(chunk.id) ?? "") + chunk.delta);
        return [];
      }
      if (chunk.type === "text-end") return [...release(chunk.id), chunk];
      return [chunk];
    },
    flush: () => [...held.keys()].flatMap((id) => release(id)),
  };
}

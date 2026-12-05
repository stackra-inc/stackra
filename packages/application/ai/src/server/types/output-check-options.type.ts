/**
 * Stackra file contract:
 * Purpose: `OutputCheckOptions`, what `outputCheckStep` checks a run's text with: the configured checks
 *          (`privacy.outputChecks`), the special words of the product's market pack, the record ids the person may see
 *          beyond the run's own tool outputs (the page's records), and whether reasoning stays hidden.
 * Boundary: a type only; every list is data from configuration, never a word written in code.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decision 28); the configuration-not-code rule.
 */
import type { AssistantServerConfig } from "#contracts/config/assistant-server-config.type";

/** How a run's text is checked. */
export interface OutputCheckOptions {
  /** The configured checks: `foreign_ids`, `special_words` (and `pii`, which the runtime's guardrail layers run). */
  readonly checks: AssistantServerConfig["privacy"]["outputChecks"];

  /** The words the `special_words` check hides (the product's market pack). */
  readonly specialWords: readonly string[];

  /** Record ids the person may see besides the run's tool outputs. */
  readonly knownIds: ReadonlySet<string>;

  /** True when reasoning stays hidden (`models.reasoning: hidden`): its chunks are dropped. */
  readonly hideReasoning: boolean;
}

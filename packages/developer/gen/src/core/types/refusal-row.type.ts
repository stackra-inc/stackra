/**
 * Stackra file contract:
 * Purpose: `RefusalRow`, one code of the published refusal catalogue: the `RefusalEntry` of `REFUSAL_CATALOGUE` with
 *          its code and its docs anchor spelled out, as `refusals.json`, the docs page and the `refusal_explain` MCP
 *          tool show it.
 * Boundary: a type only; `refusalDocument` builds every row, so the docs anchor always follows the code.
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decision 22); STA-3294 question 8 (the published refusal catalogue).
 */
import type { RefusalCode } from "#core/types/refusal-code.type";
import type { RefusalEntry } from "#core/types/refusal-entry.type";

/** One published refusal: the catalogue entry with its code and docs anchor. */
export interface RefusalRow extends RefusalEntry {
  /** The snake_case code a run prints. */
  readonly code: RefusalCode;

  /** The docs anchor that explains it: `REFUSALS_DOCS_URL#<code>`. */
  readonly docs: string;
}

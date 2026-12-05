/**
 * Stackra file contract:
 * Purpose: `AnswerBlocksProps`, the props of `AnswerBlocks` in `answer-blocks.tsx`.
 * Boundary: types only; the component and the `./assistant` entry import it from here.
 * Runtime: browser
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); ADR 0538 (decision 22).
 */
import type { BlocksPart } from "@stackra/ai/contracts";

/** Props of `AnswerBlocks`. */
export interface AnswerBlocksProps {
  /** The data of one `data-blocks` part: `{ v: 1, catalogue: "1.0", blocks }`. */
  readonly part: BlocksPart;
}

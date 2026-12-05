/**
 * Stackra file contract:
 * Purpose: `AnswerBlocksProps`, the props of the native `AnswerBlocks` in `answer-blocks.tsx`.
 * Boundary: types only; the component and the `./native/assistant` entry import it from here.
 * Runtime: react-native
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); ADR 0538 (decision 22).
 */
import type { BlocksPart } from "@stackra/ai/contracts";

/** Props of the native `AnswerBlocks`. */
export interface AnswerBlocksProps {
  /** The answer's checked `data-blocks` part. */
  readonly part: BlocksPart;
}

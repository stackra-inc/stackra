/**
 * Stackra file contract:
 * Purpose: `ANSWER_PRODUCT_BLOCKS`, the process-wide registry of a product's own answer blocks (`answer.<name>` keys
 *          beyond catalogue v1), which `answerBlocks()` merges into the validator's map.
 * Boundary: mutable data, written only through `registerAnswerProductBlocks`, which checks each entry; never written
 *           directly. Empty until a product registers its blocks at its composition root.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 21, 22 and 28, amendment of 2026-12-05: product `answer.*` blocks are
 *                     checked by the server's `AnswerValidator`).
 */
import type { BlockClass } from "@stackra/experience";

/** A product's answer blocks, by key. */
export const ANSWER_PRODUCT_BLOCKS: Map<string, BlockClass> = new Map();

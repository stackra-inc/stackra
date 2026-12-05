/**
 * Stackra file contract:
 * Purpose: `RUNWAY_ENGINE_BLOCK_REMOVED`, the one refusal of a root runway that still carries the `providers.encore`
 *          block, which 0.34.0 removed: its stable code, the runway key it quotes, its message and its fix. Gen
 *          (`encoreApp`), `stackra validate --repository` (through the runway parser) and the `stackra dev` pre-flight
 *          all print this same text, so the person sees one error wherever they meet it. It is `@stackra/runway`'s
 *          `ENGINE_BLOCK_REMOVED` message split at the code: `${code}: ${message}. ${fix}` is that message, word for
 *          word (gen does not depend on runway, so the text is held equal by a CLI test).
 * Boundary: a constant. The text quotes the user's own runway key, since the person must find it, and otherwise
 *           never names the service runtime's vendor (plan item A48).
 * Runtime: isomorphic
 * Governing contract: plan item V13 with the owner's ruling of 2026-12-04 ("hard remove now": the block is rejected
 *                     in 0.34.0, with no deprecation read and no grace period); ADR 0296 (the root runway).
 */

/** The removed block's refusal: one code and one text for gen, validate and the dev pre-flight. */
export const RUNWAY_ENGINE_BLOCK_REMOVED = {
  /** The stable refusal code (snake case, like every gen refusal). */
  code: "runway_engine_block_removed",
  /** The removed key, as the person finds it in their runway.yaml. */
  key: "providers.encore",
  /** What is wrong. */
  message:
    "the `providers.encore` block was removed in Stackra 0.34.0; Stackra runs the engine itself and needs no app key",
  /** How to fix it. */
  fix: "Delete the block from runway.yaml",
} as const;

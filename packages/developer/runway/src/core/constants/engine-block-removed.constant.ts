/**
 * Stackra file contract:
 * Purpose: `ENGINE_BLOCK_REMOVED`, the one refusal of a root runway that still holds `providers.encore` (owner,
 *          2026-12-04: "hard remove now"): the block is removed in 0.34.0, with no grace release. `parseRunway` and
 *          `readRunways` refuse it with this message, so every Runway reader (validate, show, plan, deploy and the
 *          rest) names the failure the same way. It is exported so a CLI check outside Runway reports the same
 *          text: the `stackra gen` refusal and the `stackra dev` pre-flight row of @stackra/cli use it, and gen's
 *          `RUNWAY_ENGINE_BLOCK_REMOVED` is this message split at the code (a CLI test holds the two equal).
 * Boundary: data only. The message quotes the user's own key path and names no engine.
 * Runtime: isomorphic
 * Governing contract: ADR 0296 (enforcement); plan A42 and A55; the owner's ruling of 2026-12-04.
 */

/** The code and the message of the refusal. */
export const ENGINE_BLOCK_REMOVED = Object.freeze({
  /** The stable code every surface reports. */
  code: "runway_engine_block_removed",
  /** The key path refused, as the user's file spells it. */
  path: "providers.encore",
  /** What the developer reads: what happened and the one fix. */
  message:
    "runway_engine_block_removed: the `providers.encore` block was removed in Stackra 0.34.0; Stackra runs the engine itself and needs no app key. Delete the block from runway.yaml",
});

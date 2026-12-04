/**
 * Stackra file contract:
 * Purpose: `GUARD_TARGET`, where `stackra agents sync` delivers the agent guard in a repository: the path the hook in
 *          `.claude/settings.json` and the OpenCode guard plugin run. The agent guard refuses an agent's write to any
 *          file under `.agents/hooks/`, so the delivered copy is out of the agent's reach.
 * Boundary: a frozen value.
 * Runtime: isomorphic
 * Governing contract: Stackra ADR 0293 (the agent permission tiers); loop 1 step 6 (STA-3268).
 */

/** The repository-relative path of the delivered guard. */
export const GUARD_TARGET = ".agents/hooks/guard.mjs";

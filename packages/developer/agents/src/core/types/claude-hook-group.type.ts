/**
 * Stackra file contract:
 * Purpose: `ClaudeHookGroup`, one group of a Claude Code hook event (`PreToolUse`): the tools it matches and the hooks
 *          it runs on them.
 * Boundary: type only.
 * Runtime: isomorphic
 * Governing contract: Stackra ADR 0293 (the agent permission tiers); loop 1 step 6 (STA-3268).
 */
import type { ClaudeHook } from "#core/types/claude-hook.type";

/** One hook group. */
export type ClaudeHookGroup = {
  /** Tool names joined by `|` (`Bash|Write|…`). */
  readonly matcher: string;

  /** The hooks, run in order; a deny from any of them blocks the call. */
  readonly hooks: readonly ClaudeHook[];
};

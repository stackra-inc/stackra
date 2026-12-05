/**
 * Stackra file contract:
 * Purpose: `ClaudeSettings`, a `.claude/settings.json` once the kit's floor is merged into it: every key the file had,
 *          with `permissions.deny`, `permissions.ask` and `hooks.PreToolUse` sure to be lists (`allow` only when the
 *          file had one).
 * Boundary: type only.
 * Runtime: isomorphic
 * Governing contract: Stackra ADR 0293 (the agent permission tiers); loop 1 step 6 (STA-3268).
 */
import type { ClaudeHookGroup } from "#core/types/claude-hook-group.type";

/** The merged settings. */
export type ClaudeSettings = Record<string, unknown> & {
  /** The permission lists; `allow` is the file's own, untouched. */
  permissions: Record<string, unknown> & { allow?: unknown; deny: string[]; ask: string[] };

  /** The hook events; `PreToolUse` holds the guard's group. */
  hooks: Record<string, unknown> & { PreToolUse: ClaudeHookGroup[] };
};

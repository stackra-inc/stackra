/**
 * Stackra file contract:
 * Purpose: `ClaudeSettingsFloor`, what the agent kit requires of a repository's `.claude/settings.json`: the
 *          PreToolUse hook groups that run the agent guard, and the deny and ask permission rules every repository
 *          keeps. Read from the package's `assets/claude/required-settings.yaml`.
 * Boundary: type only.
 * Runtime: isomorphic
 * Governing contract: Stackra ADR 0293 (the agent permission tiers); loop 1 step 6 (STA-3268).
 */
import type { ClaudeHookGroup } from "#core/types/claude-hook-group.type";

/** The floor: the hook groups and the permission rules a repository must hold. */
export type ClaudeSettingsFloor = {
  /** The guard's hook groups, added whole when no group of the settings runs the guard on all of their tools. */
  readonly hooks: { readonly PreToolUse: readonly ClaudeHookGroup[] };

  /** Rules added to `permissions.deny` and `permissions.ask` when missing; `allow` is never part of the floor. */
  readonly permissions: { readonly deny: readonly string[]; readonly ask: readonly string[] };
};

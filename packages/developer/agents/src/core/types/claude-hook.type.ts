/**
 * Stackra file contract:
 * Purpose: `ClaudeHook`, one Claude Code hook entry as `.claude/settings.json` holds it: a command, with its arguments
 *          in exec form, a timeout and what a failing hook does to the call.
 * Boundary: type only.
 * Runtime: isomorphic
 * Governing contract: Stackra ADR 0293 (the agent permission tiers); loop 1 step 6 (STA-3268).
 */

/** One hook entry. */
export type ClaudeHook = {
  /** Always `command` for the guard. */
  readonly type: string;

  /** The program (exec form, with `args`) or the shell line (shell form). */
  readonly command: string;

  /** Exec form: the program's arguments. */
  readonly args?: readonly string[];

  /** Seconds before Claude Code gives up on the hook. */
  readonly timeout?: number;

  /** What a hook that fails does to the call; the guard's hooks block it. */
  readonly onFailure?: string;
};

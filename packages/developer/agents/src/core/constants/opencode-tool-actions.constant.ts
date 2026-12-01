/**
 * Stackra file contract:
 * Purpose: `OPENCODE_TOOL_ACTIONS`, each Claude Code tool and the OpenCode permission action it needs: an agent whose
 *          `tools` lack every tool of an action is denied that action in OpenCode, which has no tool grant.
 * Boundary: a frozen value.
 * Runtime: isomorphic
 * Governing contract: ADR 0293 (agent permissions); STA-2941 (ported from Figentra Flow 0.11.0).
 */

/** Tool → action. */
export const OPENCODE_TOOL_ACTIONS: Readonly<Record<string, string>> = Object.freeze({
  Write: "edit",
  Edit: "edit",
  MultiEdit: "edit",
  NotebookEdit: "edit",
  Bash: "shell",
  WebFetch: "webfetch",
  WebSearch: "websearch",
  Task: "subagent",
  Agent: "subagent",
});

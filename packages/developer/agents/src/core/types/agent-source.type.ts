/**
 * Stackra file contract:
 * Purpose: `AgentSource`, one neutral agent of `.agents/agents/<name>.md`, checked: its name, description, tools,
 *          model or tier, mode, OpenCode permissions, skills, the assistants it goes to and whether it may review.
 * Boundary: type only; `agentOf` builds it from the file.
 * Runtime: isomorphic
 * Governing contract: ADR 0282 (decision 9); STA-2098 (H6); STA-2941 (ported from Figentra Flow 0.11.0).
 */

/** One agent source, checked and resolved. */
export type AgentSource = {
  /** The file stem, which `name:` must equal when it is set. */
  readonly name: string;

  /** What the agent is for and when to use it. */
  readonly description: string;

  /** Claude Code tool names; absent grants every tool. */
  readonly tools?: readonly string[];

  /** A model alias (`opus`) or `provider/model`; wins over `tier`. */
  readonly model?: string;

  /** A tier of `.agents/models.yaml`, which maps it to each assistant's model. */
  readonly tier?: string;

  /** The mode OpenCode runs the agent in. */
  readonly mode: "primary" | "subagent" | "all";

  /** OpenCode permissions, which replace the ones derived from `tools`. */
  readonly permissions?: ReadonlyArray<{
    readonly action: string;
    readonly resource: string;
    readonly effect: "allow" | "ask" | "deny";
  }>;

  /** Skills the agent preloads (Claude Code). */
  readonly skills?: readonly string[];

  /** The assistants it goes to; absent is every one. */
  readonly assistants?: readonly string[];

  /** Whether the guard lets it run a review. */
  readonly reviewer: boolean;
};

/**
 * Stackra file contract:
 * Purpose: `AGENT_ASSISTANTS`, the assistants whose agent folders `stackra agents sync` writes, each with its folder and
 *          where it keeps each kind of `.agents/` entry (`null`: a kind it does not take, or reads from `.agents/`
 *          itself). Claude Code links skills, hooks and templates; OpenCode reads `.agents/skills` itself.
 * Boundary: a frozen value; an assistant is projected only when its folder exists in the repository.
 * Runtime: isomorphic
 * Governing contract: ADR 0282 (decision 9); STA-2098 (H6); STA-2941 (ported from Figentra Flow 0.11.0).
 */

/** The assistants sync writes for, with their folders. */
export const AGENT_ASSISTANTS: Readonly<
  Record<
    "claude" | "opencode",
    {
      readonly dir: string;
      readonly map: Readonly<Record<"skills" | "agents" | "hooks" | "templates", string | null>>;
    }
  >
> = Object.freeze({
  claude: {
    dir: ".claude",
    map: { skills: "skills", agents: "agents", hooks: "hooks", templates: "templates" },
  },
  opencode: {
    dir: ".opencode",
    map: { skills: null, agents: "agents", hooks: null, templates: "templates" },
  },
});

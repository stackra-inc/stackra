/**
 * Stackra file contract:
 * Purpose: unit tests of `renderAgent`: Claude Code and OpenCode dialects with the tier's model, OpenCode's derived denies, the generated marker; modelFor, projectsTo and modelMapOf.
 * Boundary: test only; pure inputs.
 * Runtime: node (vitest)
 * Governing contract: ADR 0282 (decisions 9 and 10); ADR 0022 (test placement); STA-2941.
 */
import { describe, expect, it } from "@stackra/testing";

import { modelFor } from "#core/functions/model-for.function";
import { modelMapOf } from "#core/functions/model-map-of.function";
import { projectsTo } from "#core/functions/projects-to.function";
import { renderAgent } from "#core/functions/render-agent.function";
import type { AgentSource } from "#core/types/agent-source.type";

const models = {
  tiers: ["executor", "lead"],
  assistants: {
    claude: { executor: "sonnet", lead: "opus" },
    opencode: { executor: "bedrock/kimi" },
  },
};
const agent: AgentSource = {
  name: "reviewer",
  description: 'Says "no".',
  tools: ["Read", "Bash"],
  tier: "executor",
  mode: "subagent",
  skills: ["tdd"],
  reviewer: true,
};

describe("renderAgent", () => {
  it("writes Claude Code's dialect", () => {
    expect(renderAgent("claude", agent, "\n# r\n\n", models, ".agents/agents/reviewer.md")).toBe(
      '---\nname: reviewer\ndescription: "Says \\"no\\"."\ntools: Read, Bash\nmodel: sonnet\nskills:\n  - tdd\n---\n\n<!-- generated from .agents/agents/reviewer.md by stackra agents sync — edit the source, not this file -->\n\n# r\n',
    );
  });

  it("writes OpenCode's dialect with the actions the tools lack denied", () => {
    const text = renderAgent("opencode", agent, "# r", models, ".agents/agents/reviewer.md");
    expect(text).toContain(
      'mode: subagent\nmodel: "bedrock/kimi"\npermissions:\n  - action: "edit"',
    );
    expect(text).not.toContain('action: "shell"');
  });
});

describe("modelFor and projectsTo", () => {
  it("prefers the agent's own model", () => {
    expect(modelFor({ ...agent, model: "anthropic/claude-x" }, "claude", models)).toBe("claude-x");
    expect(modelFor({ ...agent, model: "haiku" }, "claude", models)).toBe("haiku");
    expect(modelFor({ ...agent, model: "haiku" }, "opencode", models)).toBeUndefined();
    expect(modelFor({ ...agent, tier: "lead" }, "opencode", models)).toBeUndefined();
  });

  it("projects to an assistant its list names and its tier maps", () => {
    expect(projectsTo(agent, "opencode", models)).toBe(true);
    expect(projectsTo({ ...agent, tier: "lead" }, "opencode", models)).toBe(false);
    expect(projectsTo({ ...agent, assistants: ["claude"] }, "opencode", models)).toBe(false);
  });
});

describe("modelMapOf", () => {
  it("accepts a valid file and names every error of an invalid one", () => {
    expect(modelMapOf(models)).toEqual(models);
    expect(modelMapOf({ tiers: ["a", "b"], assistants: { claude: { z: 1 } } })).toBe(
      "'assistants.claude.z' is not a tier in 'tiers'; 'assistants.opencode' is missing; tier 'a' is mapped for no assistant (use null for the assistant's default); tier 'b' is mapped for no assistant (use null for the assistant's default)",
    );
    expect(modelMapOf(null)).toMatch(/^'tiers' must be a non-empty list/);
  });
});

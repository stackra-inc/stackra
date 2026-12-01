/**
 * Stackra file contract:
 * Purpose: unit tests of `agentOf`: a valid agent source resolves with its defaults; every invalid key, name, tier, mode, assistant, skill and permission is named; parseFrontMatter reads the subset agents use.
 * Boundary: test only; pure inputs.
 * Runtime: node (vitest)
 * Governing contract: ADR 0282 (decisions 9 and 10); ADR 0022 (test placement); STA-2941.
 */
import { describe, expect, it } from "@stackra/testing";

import { agentOf } from "#core/functions/agent-of.function";
import { parseFrontMatter } from "#core/functions/parse-front-matter.function";

const models = {
  tiers: ["executor", "lead"],
  assistants: { claude: { lead: "opus" }, opencode: {} },
};

describe("agentOf", () => {
  it("resolves a valid source", () => {
    const raw =
      "---\nname: code-reviewer\ndescription: Reviews.\ntier: lead\nreviewer: true\ntools: [Read, Grep]\nskills:\n  - tdd\n---\n\n# body\n";
    expect(agentOf(raw, "code-reviewer.md", models, () => true)).toEqual({
      agent: {
        name: "code-reviewer",
        description: "Reviews.",
        tools: ["Read", "Grep"],
        tier: "lead",
        mode: "subagent",
        skills: ["tdd"],
        reviewer: true,
      },
      body: "\n# body\n",
    });
  });

  it("names every error", () => {
    const raw =
      "---\nname: other\nmodel: [x]\ntier: nope\nmode: weird\nassistants: [cursor]\nskills: [missing, plugin:ok]\nreviewer: yes\ncolor: red\npermissions:\n  - action: shell\n    effect: maybe\n---\n";
    expect(agentOf(raw, "a.md", models, () => false)).toBe(
      [
        "unknown key 'color'",
        "'reviewer' must be true or false",
        "'name' is 'other' but the file is a.md; they must match",
        "missing or non-string 'description'",
        "'model' must be a string",
        "'tier' is 'nope'; .agents/models.yaml defines: executor, lead",
        "'assistants' must be a list of: claude, opencode",
        "'mode' must be one of: primary, subagent, all",
        "skill missing is not at .agents/skills/<name>/SKILL.md",
        "'permissions[0]' needs a string action and resource and an effect of allow, ask or deny",
      ].join("; "),
    );
    expect(agentOf("---\ndescription: d\ntier: lead\n---\n", "a.md", undefined, () => true)).toBe(
      "'tier' needs .agents/models.yaml, which does not exist",
    );
  });
});

describe("parseFrontMatter", () => {
  it("reads lists over lines and refuses a file without front matter", () => {
    expect(parseFrontMatter("---\n# c\ntools: [Read,\n  Grep]\nok: false\n---\nb")).toEqual({
      data: { tools: ["Read", "Grep"], ok: false },
      body: "b",
    });
    expect(parseFrontMatter("# no")).toBe('it must start with "---"');
    expect(parseFrontMatter("---\na: b\n")).toBe('its front matter has no closing "---"');
  });
});

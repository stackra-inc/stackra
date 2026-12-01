/**
 * Stackra file contract:
 * Purpose: unit tests of `cursorRule`: a rule source becomes a Cursor .mdc (alwaysApply, globs, description, marker); codexConfig writes one TOML table per MCP server; reviewerModule lists the reviewers.
 * Boundary: test only; pure inputs.
 * Runtime: node (vitest)
 * Governing contract: ADR 0282 (decisions 9 and 10); ADR 0022 (test placement); STA-2941.
 */
import { describe, expect, it } from "@stackra/testing";

import { codexConfig } from "#core/functions/codex-config.function";
import { cursorRule } from "#core/functions/cursor-rule.function";
import { reviewerModule } from "#core/functions/reviewer-module.function";

describe("cursorRule", () => {
  it("maps always and applies_to", () => {
    expect(
      cursorRule(
        '---\ntitle: T\nalways: false\napplies_to: ["services/**", "x.json"]\ndescription: Rules\n---\n# T\n',
        ".agents/rules/t.md",
      ),
    ).toEqual({
      text: '---\ndescription: "Rules"\nglobs: services/**,x.json\nalwaysApply: false\n---\n\n<!-- generated from .agents/rules/t.md by stackra agents sync — edit the source, not this file -->\n\n# T\n',
    });
    expect(cursorRule("# none", ".agents/rules/x.md")).toBe('it must start with "---"');
  });
});

describe("codexConfig", () => {
  it("writes each server, sorted, without resolving placeholders", () => {
    expect(
      codexConfig({
        zed: { type: "http", url: "https://x.dev/mcp" },
        "a.b": { command: "npx", args: ["-y", "pkg"], env: { TOKEN: "$TOKEN" } },
      }),
    ).toBe(
      '# Generated from .mcp.yaml by stackra agents sync: edit .mcp.yaml, not this file.\n\n[mcp_servers."a.b"]\ncommand = "npx"\nargs = ["-y", "pkg"]\nenv = { TOKEN = "$TOKEN" }\n\n[mcp_servers.zed]\nurl = "https://x.dev/mcp"\n',
    );
  });
});

describe("reviewerModule", () => {
  it("lists the reviewers on one line or one per line", () => {
    expect(reviewerModule(["a", "b"])).toContain(
      'export const REVIEWER_AGENTS = new Set(["a", "b"]);',
    );
    const many = Array.from({ length: 12 }, (_, i) => `reviewer-${i}`);
    expect(reviewerModule(many)).toContain('new Set([\n  "reviewer-0",');
  });
});

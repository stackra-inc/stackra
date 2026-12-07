/**
 * Stackra file contract:
 * Purpose: unit tests of `opencodeConfig` and `cursorMcpConfig`, the MCP configs `stackra agents setup` writes for
 *          OpenCode and Cursor: OpenCode's `local` and `remote` shapes, servers sorted by name, placeholders copied as
 *          they are, no `mcp` key without a server; Cursor's `.mcp.json` shape.
 * Boundary: test only; pure.
 * Runtime: node (vitest)
 * Governing contract: ADR 0282 (decisions 9 and 10); ADR 0173; ADR 0022 (test placement); STA-3624.
 */
import { describe, expect, it } from "@stackra/testing";

import { AGENT_SETUP_TARGETS } from "#core/constants/agent-setup-targets.constant";
import { cursorMcpConfig } from "#core/functions/cursor-mcp-config.function";
import { opencodeConfig } from "#core/functions/opencode-config.function";

describe("opencodeConfig", () => {
  it("writes a command server as local and a url server as remote, sorted by name", () => {
    const text = opencodeConfig({
      zeta: { url: "https://mcp.example.com/mcp", headers: { Authorization: "Bearer $TOKEN" } },
      alpha: { command: "npx", args: ["-y", "@scope/mcp@1.0.0"], env: { KEY: "$KEY" } },
    });
    expect(text.endsWith("}\n")).toBe(true);
    const config = JSON.parse(text) as { mcp: Record<string, unknown> };
    expect(Object.keys(config.mcp)).toEqual(["alpha", "zeta"]);
    expect(config.mcp).toEqual({
      alpha: {
        type: "local",
        command: ["npx", "-y", "@scope/mcp@1.0.0"],
        environment: { KEY: "$KEY" },
        enabled: true,
      },
      zeta: {
        type: "remote",
        url: "https://mcp.example.com/mcp",
        headers: { Authorization: "Bearer $TOKEN" },
        enabled: true,
      },
    });
  });

  it("writes only the schema and the instructions without a server", () => {
    expect(JSON.parse(opencodeConfig(undefined))).toEqual({
      $schema: "https://opencode.ai/config.json",
      instructions: ["AGENTS.md"],
    });
  });
});

describe("cursorMcpConfig", () => {
  it("is the servers in the .mcp.json shape, sorted by name", () => {
    expect(cursorMcpConfig({ b: { url: "https://b" }, a: { command: "a" } })).toBe(
      '{\n  "mcpServers": {\n    "a": {\n      "command": "a"\n    },\n    "b": {\n      "url": "https://b"\n    }\n  }\n}\n',
    );
  });
});

describe("AGENT_SETUP_TARGETS", () => {
  it("lists the four tools with a dot folder each", () => {
    expect(Object.keys(AGENT_SETUP_TARGETS)).toEqual([
      "claude-code",
      "opencode",
      "cursor",
      "codex",
    ]);
    for (const spec of Object.values(AGENT_SETUP_TARGETS))
      expect(spec.folder).toMatch(/^\.[a-z]+$/);
  });
});

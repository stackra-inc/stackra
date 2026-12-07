/**
 * Stackra file contract:
 * Purpose: unit tests of `setupAgents` (`stackra agents setup --target <tool>`): for each tool it makes the tool's
 *          folder and writes the seed files sync does not render (Cursor's `.cursor/mcp.json`, OpenCode's
 *          `opencode.json` and guard plugin), then runs sync, so the project passes `stackra agents check` for every
 *          tool at once; a second run changes nothing; a seed already there, or whose job another file does
 *          (`opencode.jsonc`, a plugin that runs the guard), is kept; a link where a folder belongs is a conflict and
 *          nothing is written through it; an invalid `.mcp.yaml` is broken and no MCP seed is made from it.
 * Boundary: test only; writes small repositories under the OS temp directory.
 * Runtime: node (vitest)
 * Governing contract: ADR 0282 (decisions 9 and 10, as amended by STA-2941); ADR 0022 (test placement); STA-3624.
 */
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

import { afterEach, describe, expect, it } from "@stackra/testing";

import { GUARD_TARGET } from "#core/constants/guard-target.constant";
import { kitAssetPath } from "#node/functions/kit-asset-path.function";
import { setupAgents } from "#node/functions/setup-agents.function";
import { syncAgents } from "#node/functions/sync-agents.function";

/** The repositories a test made, removed after it. */
const made: string[] = [];

/** A repository holding `files`. */
const repository = (files: Readonly<Record<string, string>>): string => {
  const root = mkdtempSync(join(tmpdir(), "agents-setup-"));
  made.push(root);
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  }
  return root;
};

afterEach(() => {
  for (const root of made.splice(0)) rmSync(root, { recursive: true, force: true });
});

/** The sources of a small app: one agent, one rule, a local and a remote MCP server, AGENTS.md. */
const APP = {
  ".agents/models.yaml":
    "tiers: [executor]\nassistants:\n  claude:\n    executor: sonnet\n  opencode:\n    executor: null\n",
  ".agents/agents/reviewer.md":
    "---\ndescription: Reviews.\ntier: executor\nreviewer: true\ntools: [Read]\n---\n# reviewer\n",
  ".agents/rules/secrets.md":
    "---\ntitle: Secrets\nalways: true\ndescription: No values.\n---\n# Secrets\n",
  ".mcp.yaml":
    "mcpServers:\n  stackra:\n    command: pnpm\n    args: [exec, stackra, mcp]\n    env:\n      STACKRA_LANE: $STACKRA_LANE\n  linear:\n    type: http\n    url: https://mcp.linear.app/mcp\n",
  "AGENTS.md": "# Agents\n",
};

/** A file's text. */
const text = (root: string, path: string): string => readFileSync(join(root, path), "utf8");

describe("setupAgents", () => {
  it("prepares every tool at once, so the project passes agents check for all four", () => {
    const root = repository(APP);
    const setup = setupAgents(root, ["codex", "cursor", "opencode", "claude-code", "cursor"]);
    // The order is the table's, each tool once.
    expect(setup.targets).toEqual(["claude-code", "opencode", "cursor", "codex"]);
    expect(setup.created).toEqual([".claude", ".opencode", ".cursor", ".codex"]);
    expect(setup.seeded).toEqual([
      "opencode.json",
      ".opencode/plugins/guard/index.mjs",
      ".cursor/mcp.json",
    ]);
    expect(setup.conflict).toEqual([]);
    expect(setup.broken).toEqual([]);
    expect(setup.projection.conflict).toEqual([]);
    expect(setup.projection.broken).toEqual([]);

    // What sync renders for each tool once its folder exists.
    expect(existsSync(join(root, ".claude/agents/reviewer.md"))).toBe(true);
    expect(existsSync(join(root, ".cursor/rules/secrets.mdc"))).toBe(true);
    expect(text(root, ".codex/config.toml")).toContain("[mcp_servers.stackra]");
    expect(existsSync(join(root, GUARD_TARGET))).toBe(true);
    expect(existsSync(join(root, ".mcp.json"))).toBe(true);

    // The seeds.
    expect(JSON.parse(text(root, ".cursor/mcp.json"))).toEqual({
      mcpServers: {
        linear: { type: "http", url: "https://mcp.linear.app/mcp" },
        stackra: {
          command: "pnpm",
          args: ["exec", "stackra", "mcp"],
          env: { STACKRA_LANE: "$STACKRA_LANE" },
        },
      },
    });
    expect(JSON.parse(text(root, "opencode.json"))).toEqual({
      $schema: "https://opencode.ai/config.json",
      instructions: ["AGENTS.md"],
      mcp: {
        linear: { type: "remote", url: "https://mcp.linear.app/mcp", enabled: true },
        stackra: {
          type: "local",
          command: ["pnpm", "exec", "stackra", "mcp"],
          environment: { STACKRA_LANE: "$STACKRA_LANE" },
          enabled: true,
        },
      },
    });
    expect(text(root, ".opencode/plugins/guard/index.mjs")).toBe(
      readFileSync(kitAssetPath("opencode/guard-plugin.mjs"), "utf8"),
    );

    // The project now passes `stackra agents check`, OpenCode's guard plugin included.
    const check = syncAgents(root, { check: true });
    expect([...check.drift, ...check.conflict, ...check.broken]).toEqual([]);
  });

  it("changes nothing on a second run", () => {
    const root = repository(APP);
    setupAgents(root, ["opencode", "cursor"]);
    const again = setupAgents(root, ["opencode", "cursor"]);
    expect(again.created).toEqual([]);
    expect(again.seeded).toEqual([]);
    expect(again.kept).toEqual([
      "opencode.json: already there; setup never overwrites it",
      ".opencode/plugins/guard/index.mjs: already there; setup never overwrites it",
      ".cursor/mcp.json: already there; setup never overwrites it",
    ]);
    expect([...again.projection.written, ...again.projection.linked]).toEqual([]);
  });

  it("keeps a seed whose job another file does, and never overwrites the project's own", () => {
    const root = repository({
      ...APP,
      "opencode.jsonc": "// the project's own\n{}\n",
      ".opencode/plugins/mine.mjs": `export const G = "${GUARD_TARGET}";\n`,
      ".cursor/mcp.json": '{"mcpServers":{}}\n',
    });
    const setup = setupAgents(root, ["opencode", "cursor"]);
    expect(setup.seeded).toEqual([]);
    expect(setup.kept).toEqual([
      "opencode.json: opencode.jsonc is there and does its job",
      ".opencode/plugins/guard/index.mjs: an OpenCode plugin already runs .agents/hooks/guard.mjs",
      ".cursor/mcp.json: already there; setup never overwrites it",
    ]);
    expect(existsSync(join(root, "opencode.json"))).toBe(false);
    expect(text(root, ".cursor/mcp.json")).toBe('{"mcpServers":{}}\n');
  });

  it("writes no Cursor MCP file without a .mcp.yaml, but still OpenCode's config", () => {
    const root = repository({ "AGENTS.md": "# Agents\n" });
    const setup = setupAgents(root, ["cursor", "opencode"]);
    expect(setup.kept).toEqual([".cursor/mcp.json: no .mcp.yaml, so no MCP server to list"]);
    expect(JSON.parse(text(root, "opencode.json"))).toEqual({
      $schema: "https://opencode.ai/config.json",
      instructions: ["AGENTS.md"],
    });
  });

  it("refuses a link where a tool's folder belongs and writes nothing through it", () => {
    const root = repository(APP);
    const elsewhere = repository({});
    symlinkSync(elsewhere, join(root, ".cursor"));
    const setup = setupAgents(root, ["cursor", "codex"]);
    expect(setup.conflict).toEqual([
      ".cursor: a symbolic link where Cursor's folder belongs; setup writes nothing for cursor",
    ]);
    expect(setup.created).toEqual([".codex"]);
    expect(existsSync(join(elsewhere, "mcp.json"))).toBe(false);
  });

  it("reports an invalid .mcp.yaml as broken and makes no MCP seed from it", () => {
    const root = repository({ ...APP, ".mcp.yaml": "mcpServers: [nope]\n" });
    const setup = setupAgents(root, ["cursor", "opencode"]);
    expect(setup.broken).toEqual([".mcp.yaml: mcpServers must be a map of servers"]);
    expect(setup.seeded).toEqual([".opencode/plugins/guard/index.mjs"]);
    expect(setup.kept).toEqual([
      "opencode.json: not written while .mcp.yaml is broken",
      ".cursor/mcp.json: not written while .mcp.yaml is broken",
    ]);
  });
});

/**
 * Stackra file contract:
 * Purpose: unit tests of `syncAgents`: from `.agents/` it writes each assistant's agents, links skills, hooks and
 *          templates, the reviewer list, `CLAUDE.md`, `.mcp.json` and, where their folders exist, Cursor rules and
 *          Codex's config (the agent guard and the settings floor have their own file,
 *          deliver-guard.function.test.ts); `check` reports drift and writes nothing; a hand-written file is a conflict,
 *          but a `CLAUDE.md` that only imports `AGENTS.md` (the starter's) is kept and passes check (STA-3462); a removed
 *          source prunes its output; a broken source or models file is reported.
 * Boundary: test only; writes small repositories under the OS temp directory.
 * Runtime: node (vitest)
 * Governing contract: ADR 0282 (decisions 9 and 10); ADR 0022 (test placement); STA-2941.
 */
import {
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

import { describe, expect, it } from "@stackra/testing";

import { syncAgents } from "#node/functions/sync-agents.function";

// @covers sta-2941:AC-001 sta-2941:AC-002

/** A repository holding `files`. */
const repository = (files: Readonly<Record<string, string>>): string => {
  const root = mkdtempSync(join(tmpdir(), "agents-sync-"));
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  }
  return root;
};

const SOURCES = {
  ".agents/models.yaml":
    "tiers: [executor]\nassistants:\n  claude:\n    executor: sonnet\n  opencode:\n    executor: null\n",
  ".agents/agents/reviewer.md":
    "---\ndescription: Reviews.\ntier: executor\nreviewer: true\ntools: [Read]\n---\n# reviewer\n",
  ".agents/skills/tdd/SKILL.md": "---\nname: tdd\n---\n",
  ".agents/hooks/hint.mjs": "export {};\n",
  ".agents/templates/spec-template.md": "# [FEATURE]\n",
  ".agents/rules/secrets.md":
    "---\ntitle: Secrets\nalways: true\ndescription: No values.\n---\n# Secrets\n",
  ".mcp.yaml": "mcpServers:\n  linear:\n    type: http\n    url: https://mcp.linear.app/mcp\n",
  "AGENTS.md": "# Agents\n",
  ".claude/.keep": "",
  // OpenCode's guard plugin, as the template writes it: check reports drift without one (review M5).
  ".opencode/plugins/guard/index.mjs":
    'export const GUARD = new URL("../../../.agents/hooks/guard.mjs", import.meta.url);\n',
  ".cursor/.keep": "",
  ".codex/.keep": "",
};

describe("syncAgents", () => {
  it("writes every tool's files, then finds nothing to do", () => {
    const root = repository(SOURCES);
    const first = syncAgents(root);
    expect(first.broken).toEqual([]);
    expect(first.conflict).toEqual([]);
    expect(first.written.sort()).toEqual([
      ".agents/hooks/_reviewer-agents.mjs",
      ".agents/hooks/guard.mjs",
      ".claude/agents/reviewer.md",
      ".claude/settings.json",
      ".codex/config.toml",
      ".cursor/rules/secrets.mdc",
      ".mcp.json",
      ".opencode/agents/reviewer.md",
      "CLAUDE.md",
    ]);
    expect(first.linked.sort()).toEqual([
      ".claude/hooks/_reviewer-agents.mjs",
      ".claude/hooks/guard.mjs",
      ".claude/hooks/hint.mjs",
      ".claude/skills/tdd",
      ".claude/templates/spec-template.md",
      ".opencode/templates/spec-template.md",
    ]);
    expect(lstatSync(join(root, ".claude/skills/tdd")).isSymbolicLink()).toBe(true);
    expect(readFileSync(join(root, ".claude/agents/reviewer.md"), "utf8")).toContain(
      "model: sonnet",
    );
    expect(readFileSync(join(root, "CLAUDE.md"), "utf8")).toContain("@AGENTS.md");
    expect(JSON.parse(readFileSync(join(root, ".mcp.json"), "utf8")).mcpServers.linear.type).toBe(
      "http",
    );
    const again = syncAgents(root, { check: true });
    expect([...again.drift, ...again.conflict, ...again.broken]).toEqual([]);
    expect(again.ok).toBeGreaterThan(10);
  });

  it("reports drift in check mode and writes nothing", () => {
    const root = repository(SOURCES);
    const check = syncAgents(root, { check: true });
    expect(check.drift).toEqual(
      expect.arrayContaining([".claude/agents/reviewer.md: missing", "CLAUDE.md: missing"]),
    );
    expect(check.drift).not.toContain(".mcp.json: stale");
    expect(existsSync(join(root, "CLAUDE.md"))).toBe(false);
    syncAgents(root);
    writeFileSync(join(root, ".mcp.json"), "{}\n");
    expect(syncAgents(root, { check: true }).drift).toEqual([".mcp.json: stale"]);
  });

  it("never overwrites a hand-written file and prunes a removed source's output", () => {
    const root = repository({ ...SOURCES, "CLAUDE.md": "my own notes\n" });
    expect(syncAgents(root).conflict).toEqual([
      "CLAUDE.md: a file stackra agents sync did not generate",
    ]);
    rmSync(join(root, ".agents/agents/reviewer.md"));
    writeFileSync(join(root, ".agents/agents/other.md"), "---\ndescription: Other.\n---\n# o\n");
    const next = syncAgents(root);
    expect(next.pruned).toEqual([".claude/agents/reviewer.md", ".opencode/agents/reviewer.md"]);
  });

  /** The starter's `CLAUDE.md` carries its file contract and the import: kept as it is, and check passes (R5). */
  it("keeps a CLAUDE.md that only imports AGENTS.md, in sync and in check", () => {
    const documented =
      "<!--\nStackra file contract:\nPurpose: Claude Code's entry file; it imports AGENTS.md.\n-->\n\n@AGENTS.md\n";
    const root = repository({ ...SOURCES, "CLAUDE.md": documented });
    const first = syncAgents(root);
    expect(first.conflict).toEqual([]);
    expect(first.written).not.toContain("CLAUDE.md");
    expect(readFileSync(join(root, "CLAUDE.md"), "utf8")).toBe(documented);
    const check = syncAgents(root, { check: true });
    expect(check.drift).toEqual([]);
    expect(check.conflict).toEqual([]);
  });

  it("reports broken sources", () => {
    expect(syncAgents(repository({ ".agents/models.yaml": "tiers: []\n" })).broken[0]).toMatch(
      /^\.agents\/models\.yaml: 'tiers' must be a non-empty list/,
    );
    const root = repository({
      ".agents/agents/bad.md": "no front matter\n",
      ".mcp.yaml": "mcpServers:\n  x: {}\n",
      ".agents/rules/r.md": "plain\n",
      ".cursor/.keep": "",
    });
    expect(syncAgents(root).broken).toEqual([
      '.agents/agents/bad.md: it must start with "---"',
      '.agents/rules/r.md: it must start with "---"',
      ".mcp.yaml: server 'x' needs a string command or url",
    ]);
  });
});

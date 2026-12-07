/**
 * Stackra file contract:
 * Purpose: unit tests of the safety rules `syncAgents` keeps around the guard and the settings floor (the review of
 *          loop 1 step 6):
 *          - M2: a symbolic link at `.claude/`, `.claude/settings.json`, `.agents/`, `.agents/hooks/` or the guard is
 *            a conflict, and nothing is written through it (the link's target stays as it was);
 *          - L2: a folder at the guard's path is a conflict, not a crash;
 *          - M1: `disableAllHooks: true` in `.claude/settings.json` or `.claude/settings.local.json` is drift, and sync
 *            never writes `settings.local.json`;
 *          - L1: a settings file whose governed blocks have the wrong shape is broken and left alone;
 *          - M5: where OpenCode is set up, check reports drift until a plugin runs the guard.
 * Boundary: test only; writes small repositories (and link targets) under the OS temp directory.
 * Runtime: node (vitest)
 * Governing contract: Stackra ADR 0293 (the agent permission tiers); ADR 0022 (test placement); STA-3268.
 */
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

import { describe, expect, it } from "@stackra/testing";

import { syncAgents } from "#node/functions/sync-agents.function";

/** A repository holding `files`. */
const repository = (files: Readonly<Record<string, string>>): string => {
  const root = mkdtempSync(join(tmpdir(), "agents-safety-"));
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  }
  return root;
};

/** An empty folder outside every repository, for a link to point at. */
const elsewhere = (): string => mkdtempSync(join(tmpdir(), "agents-elsewhere-"));

/** The conflict line a link at `path` gives. */
const linkLine = (path: string): string =>
  `${path}: a symbolic link; stackra agents sync writes nothing through a link (make it a real file or folder)`;

/** The OpenCode guard plugin as the template writes it. */
const PLUGIN =
  'export const GUARD = new URL("../../../.agents/hooks/guard.mjs", import.meta.url);\n';

describe("syncAgents never writes through a link (M2)", () => {
  it("refuses a linked .claude/ folder and leaves its target empty", () => {
    const target = elsewhere();
    const root = repository({ "README.md": "# app\n" });
    symlinkSync(target, join(root, ".claude"));
    const out = syncAgents(root);
    expect(out.conflict).toEqual([linkLine(".claude")]);
    expect(readdirSync(target)).toEqual([]);
  });

  it("refuses a linked .claude/settings.json and leaves the linked file as it was", () => {
    const target = join(elsewhere(), "settings.json");
    writeFileSync(target, "{}\n");
    const root = repository({ ".claude/.keep": "" });
    symlinkSync(target, join(root, ".claude/settings.json"));
    const out = syncAgents(root);
    expect(out.conflict).toEqual([linkLine(".claude/settings.json")]);
    expect(readFileSync(target, "utf8")).toBe("{}\n");
    expect(syncAgents(root, { check: true }).conflict).toEqual([linkLine(".claude/settings.json")]);
  });

  it("refuses a linked .agents/ folder and writes no guard into its target", () => {
    const target = elsewhere();
    const root = repository({ ".claude/.keep": "" });
    symlinkSync(target, join(root, ".agents"));
    const out = syncAgents(root);
    expect(out.conflict).toEqual([linkLine(".agents")]);
    expect(readdirSync(target)).toEqual([]);
  });

  it("refuses a linked .agents/hooks/ folder and writes no guard into its target", () => {
    const target = elsewhere();
    const root = repository({ ".claude/.keep": "", ".agents/.keep": "" });
    symlinkSync(target, join(root, ".agents/hooks"));
    const out = syncAgents(root);
    expect(out.conflict).toEqual([linkLine(".agents/hooks")]);
    expect(readdirSync(target)).toEqual([]);
  });

  it("refuses a linked guard, dangling or not, and never writes the link's target", () => {
    const target = join(elsewhere(), "guard.mjs");
    const root = repository({ ".claude/.keep": "", ".agents/hooks/.keep": "" });
    symlinkSync(target, join(root, ".agents/hooks/guard.mjs"));
    expect(syncAgents(root).conflict).toEqual([linkLine(".agents/hooks/guard.mjs")]);
    expect(existsSync(target)).toBe(false);
  });
});

describe("syncAgents reports what it cannot fix", () => {
  it("reports a folder at the guard's path as a conflict instead of crashing (L2)", () => {
    const root = repository({ ".claude/.keep": "", ".agents/hooks/guard.mjs/.keep": "" });
    expect(syncAgents(root).conflict).toEqual([
      ".agents/hooks/guard.mjs: not a file where the kit's guard belongs; remove it and run stackra agents sync",
    ]);
  });

  it("reports disableAllHooks in either settings file and never writes settings.local.json (M1)", () => {
    const local = `${JSON.stringify({ disableAllHooks: true })}\n`;
    const root = repository({
      ".claude/settings.json": `${JSON.stringify({ disableAllHooks: true })}\n`,
      ".claude/settings.local.json": local,
    });
    syncAgents(root);
    const check = syncAgents(root, { check: true });
    expect(check.drift).toEqual([
      ".claude/settings.local.json: disableAllHooks is true, so no hook runs, the agent guard included; remove the key by hand",
      ".claude/settings.json: disableAllHooks is true, so no hook runs, the agent guard included; remove the key by hand",
    ]);
    expect(readFileSync(join(root, ".claude/settings.local.json"), "utf8")).toBe(local);
    // Sync added the floor but kept the developer's key: removing it is theirs to do.
    expect(JSON.parse(readFileSync(join(root, ".claude/settings.json"), "utf8"))).toHaveProperty(
      "disableAllHooks",
      true,
    );
  });

  it("leaves a settings file whose governed blocks have the wrong shape alone (L1)", () => {
    for (const [settings, message] of [
      [{ hooks: [] }, "hooks must be an object"],
      [{ hooks: { PreToolUse: {} } }, "hooks.PreToolUse must be a list"],
      [{ permissions: [] }, "permissions must be an object"],
      [{ permissions: { deny: "Bash(git push*)" } }, "permissions.deny must be a list"],
      [{ permissions: { ask: {} } }, "permissions.ask must be a list"],
    ] as const) {
      const text = `${JSON.stringify(settings)}\n`;
      const root = repository({ ".claude/settings.json": text });
      expect(syncAgents(root).broken).toEqual([
        `.claude/settings.json: ${message}; fix it by hand (stackra agents sync leaves the file alone)`,
      ]);
      expect(readFileSync(join(root, ".claude/settings.json"), "utf8")).toBe(text);
    }
  });
});

describe("syncAgents checks OpenCode's guard plugin (M5)", () => {
  const drift =
    ".opencode/plugins: no OpenCode plugin runs .agents/hooks/guard.mjs, so OpenCode calls are not guarded; run `stackra agents setup --target opencode` to add the guard plugin (.opencode/plugins/guard/)";

  it("reports drift where OpenCode is set up and no plugin runs the guard, by folder or by config alone", () => {
    for (const files of [
      { ".opencode/.keep": "" },
      { "opencode.jsonc": "{}\n" },
      { "opencode.json": "{}\n" },
    ]) {
      const root = repository(files);
      syncAgents(root);
      expect(syncAgents(root, { check: true }).drift).toEqual([drift]);
      expect(existsSync(join(root, ".agents/hooks/guard.mjs"))).toBe(true);
    }
  });

  it("passes when a plugin under .opencode/plugins/ (or the older .opencode/plugin/) runs the guard", () => {
    for (const path of [
      ".opencode/plugins/guard/index.mjs",
      ".opencode/plugins/guard.ts",
      ".opencode/plugin/guard.js",
    ]) {
      const root = repository({ [path]: PLUGIN });
      syncAgents(root);
      const check = syncAgents(root, { check: true });
      expect([...check.drift, ...check.conflict, ...check.broken]).toEqual([]);
    }
  });

  it("does not count a plugin that names another file, or a non-plugin file that names the guard", () => {
    for (const files of [
      { ".opencode/plugins/other.mjs": "export const X = 1;\n" },
      { ".opencode/plugins/guard/README.md": "runs .agents/hooks/guard.mjs\n" },
    ]) {
      const root = repository(files);
      syncAgents(root);
      expect(syncAgents(root, { check: true }).drift).toEqual([drift]);
    }
  });
});

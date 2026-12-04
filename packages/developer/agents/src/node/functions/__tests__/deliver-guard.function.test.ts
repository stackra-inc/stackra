/**
 * Stackra file contract:
 * Purpose: unit tests of the guard's delivery through `syncAgents` (loop 1 step 6, item 2). In a repository with
 *          `.claude/` or `.opencode/`:
 *          - sync writes `.agents/hooks/guard.mjs` byte for byte from the asset, and links it into `.claude/hooks/`;
 *          - check fails while the copy is missing or differs;
 *          - a hand-changed copy is a conflict that sync never overwrites;
 *          - a repository with no assistant folder gets no guard.
 *          It also covers `.claude/settings.json`: sync adds the kit's missing rules and hook group, never an allow
 *          rule, and check reports what is missing.
 * Boundary: test only; writes small repositories under the OS temp directory.
 * Runtime: node (vitest)
 * Governing contract: Stackra ADR 0293 (the agent permission tiers); ADR 0022 (test placement); STA-3268.
 */
import {
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

import { describe, expect, it } from "@stackra/testing";

import { kitAssetPath } from "#node/functions/kit-asset-path.function";
import { syncAgents } from "#node/functions/sync-agents.function";

/** The guard the package ships. */
const GUARD = readFileSync(kitAssetPath("hooks/guard.mjs"));

/** A repository holding `files`. */
const repository = (files: Readonly<Record<string, string>>): string => {
  const root = mkdtempSync(join(tmpdir(), "agents-guard-"));
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  }
  return root;
};

/** The parsed `.claude/settings.json` of `root`. */
const settingsOf = (root: string) =>
  JSON.parse(readFileSync(join(root, ".claude/settings.json"), "utf8")) as {
    permissions: { allow?: string[]; deny: string[]; ask: string[] };
    hooks: { PreToolUse: { matcher: string; hooks: { command: string; args?: string[] }[] }[] };
  };

describe("syncAgents delivers the agent guard", () => {
  it("writes the guard byte for byte where the hook runs it, then check passes", () => {
    const root = repository({ ".claude/settings.json": "{}\n" });
    expect(syncAgents(root, { check: true }).drift).toContain(".agents/hooks/guard.mjs: missing");
    const first = syncAgents(root);
    expect(first.broken).toEqual([]);
    expect(first.conflict).toEqual([]);
    expect(first.written).toEqual(expect.arrayContaining([".agents/hooks/guard.mjs"]));
    expect(readFileSync(join(root, ".agents/hooks/guard.mjs")).equals(GUARD)).toBe(true);
    expect(lstatSync(join(root, ".claude/hooks/guard.mjs")).isSymbolicLink()).toBe(true);
    const again = syncAgents(root, { check: true });
    expect([...again.drift, ...again.conflict, ...again.broken]).toEqual([]);
  });

  it("delivers it for OpenCode alone too, and not where no assistant is set up", () => {
    const opencode = repository({ ".opencode/.keep": "" });
    syncAgents(opencode);
    expect(readFileSync(join(opencode, ".agents/hooks/guard.mjs")).equals(GUARD)).toBe(true);
    const none = repository({ "README.md": "# app\n" });
    syncAgents(none);
    expect(existsSync(join(none, ".agents/hooks/guard.mjs"))).toBe(false);
  });

  it("fails check on a changed copy, and sync never overwrites it", () => {
    const root = repository({ ".claude/.keep": "" });
    syncAgents(root);
    const changed = `${GUARD.toString("utf8")}\n// a rule this app added\n`;
    writeFileSync(join(root, ".agents/hooks/guard.mjs"), changed);
    const check = syncAgents(root, { check: true });
    expect(check.conflict).toEqual([
      ".agents/hooks/guard.mjs: differs from every guard the kit shipped; restore it from @stackra/agents (the owner decides)",
    ]);
    const sync = syncAgents(root);
    expect(sync.conflict).toHaveLength(1);
    expect(readFileSync(join(root, ".agents/hooks/guard.mjs"), "utf8")).toBe(changed);
  });
});

describe("syncAgents holds .claude/settings.json to the kit's floor", () => {
  it("adds the missing deny and ask rules and the guard's hook, and never an allow rule", () => {
    const root = repository({
      ".claude/settings.json": `${JSON.stringify(
        {
          env: { A: "1" },
          permissions: {
            allow: ["Bash(git push*)", "Bash(pnpm *)"],
            deny: ["Bash(my-own *)"],
            ask: [],
          },
        },
        null,
        2,
      )}\n`,
    });
    const check = syncAgents(root, { check: true });
    expect(check.drift.find((d) => d.startsWith(".claude/settings.json: "))).toMatch(
      /thing\(s\) the agent kit requires are missing: deny /,
    );
    syncAgents(root);
    const settings = settingsOf(root);
    expect(settings.permissions.allow).toEqual(["Bash(git push*)", "Bash(pnpm *)"]);
    expect(settings.permissions.deny[0]).toBe("Bash(my-own *)");
    expect(settings.permissions.deny.length).toBeGreaterThan(100);
    expect(settings.permissions.ask.length).toBeGreaterThan(50);
    const guardGroup = settings.hooks.PreToolUse.find((g) =>
      g.hooks.some((h) =>
        [h.command, ...(h.args ?? [])].join(" ").includes(".agents/hooks/guard.mjs"),
      ),
    );
    expect(guardGroup?.matcher).toBe("Bash|PowerShell|Edit|Write|MultiEdit|NotebookEdit");
    const again = syncAgents(root, { check: true });
    expect([...again.drift, ...again.conflict, ...again.broken]).toEqual([]);
  });

  it("reports a guard group with only the exec form as drift, then adds the full group beside it", () => {
    const root = repository({ ".claude/.keep": "" });
    expect(syncAgents(root).broken).toEqual([]);
    const settings = settingsOf(root);
    const full = settings.hooks.PreToolUse.at(-1);
    if (full === undefined) throw new Error("sync wrote no guard group");
    const weak = { ...full, hooks: full.hooks.filter((h) => h.args !== undefined) };
    settings.hooks.PreToolUse = [weak];
    writeFileSync(join(root, ".claude/settings.json"), `${JSON.stringify(settings, null, 2)}\n`);
    const check = syncAgents(root, { check: true });
    expect(check.drift).toEqual([
      ".claude/settings.json: 1 thing(s) the agent kit requires are missing: hook Bash|PowerShell|Edit|Write|MultiEdit|NotebookEdit runs .agents/hooks/guard.mjs in exec and shell form, both blocking",
    ]);
    syncAgents(root);
    expect(settingsOf(root).hooks.PreToolUse).toEqual([weak, full]);
    const again = syncAgents(root, { check: true });
    expect([...again.drift, ...again.conflict, ...again.broken]).toEqual([]);
  });

  it("creates the settings from the floor when the file is missing, and leaves a broken file alone", () => {
    const fresh = repository({ ".claude/.keep": "" });
    syncAgents(fresh);
    expect(settingsOf(fresh).permissions).not.toHaveProperty("allow");
    const broken = repository({ ".claude/settings.json": "[1, 2]\n" });
    expect(syncAgents(broken).broken).toContain(
      ".claude/settings.json: it must hold a JSON object",
    );
    expect(readFileSync(join(broken, ".claude/settings.json"), "utf8")).toBe("[1, 2]\n");
  });
});

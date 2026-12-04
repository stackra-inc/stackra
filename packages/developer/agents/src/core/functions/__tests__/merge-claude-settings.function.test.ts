/**
 * Stackra file contract:
 * Purpose: unit tests of `mergeClaudeSettings`, the rule that `stackra agents sync` never loosens an app's permission
 *          lists (loop 1 step 6, item 3): it adds the floor's missing deny and ask rules and the guard's hook group,
 *          never removes or reorders a rule an app holds, never touches `allow` and never adds an allow rule, counts
 *          a required ask rule an app keeps under deny as met (deny is stricter), and leaves its input untouched. The
 *          guard's group counts as present only when one group covers every tool and holds both hook forms, each with
 *          `onFailure: block`; a weaker group is kept and the full group added beside it, and a second merge changes
 *          nothing. A generated sweep holds the same properties over many settings shapes.
 * Boundary: test only; pure values.
 * Runtime: node (vitest)
 * Governing contract: Stackra ADR 0293 (the agent permission tiers); ADR 0022 (test placement); STA-3268.
 */
import { describe, expect, it } from "@stackra/testing";

import { mergeClaudeSettings } from "#core/functions/merge-claude-settings.function";
import type { ClaudeSettingsFloor } from "#core/types/claude-settings-floor.type";

/** The guard's exec-form hook, as the kit's floor holds it. */
const EXEC = {
  type: "command",
  command: "node",
  args: ["${CLAUDE_PROJECT_DIR}/.agents/hooks/guard.mjs"],
  timeout: 5,
  onFailure: "block",
};

/** The guard's shell-form hook, as the kit's floor holds it. */
const SHELL = {
  type: "command",
  command: 'command node "$CLAUDE_PROJECT_DIR/.agents/hooks/guard.mjs" || exit 2',
  timeout: 5,
  onFailure: "block",
};

/** The guard's group, as the kit's floor names it: both forms, each blocking. */
const GROUP = {
  matcher: "Bash|PowerShell|Edit|Write|MultiEdit|NotebookEdit",
  hooks: [EXEC, SHELL],
};

/** The line `missing` holds when the guard's group is added. */
const HOOK_LINE = `hook ${GROUP.matcher} runs .agents/hooks/guard.mjs in exec and shell form, both blocking`;

/** A small floor. */
const FLOOR: ClaudeSettingsFloor = {
  hooks: { PreToolUse: [GROUP] },
  permissions: {
    deny: ["Bash(git push*)", "Read(//**/.env)"],
    ask: ["Bash(rm *)", "Bash(git reset*)"],
  },
};

/** Settings that already meet the floor. */
const MET = () => ({
  $schema: "https://json.schemastore.org/claude-code-settings.json",
  permissions: {
    allow: ["Bash(pnpm *)"],
    deny: ["Read(//**/.env)", "Bash(git push*)", "Bash(curl *)"],
    ask: ["Bash(git reset*)", "Bash(rm *)"],
  },
  hooks: { PreToolUse: [GROUP] },
});

describe("mergeClaudeSettings", () => {
  it("changes nothing when the floor is met, whatever the order of the app's rules", () => {
    const settings = MET();
    const out = mergeClaudeSettings(settings, FLOOR);
    expect(out.missing).toEqual([]);
    expect(out.settings).toEqual(settings);
  });

  it("adds a missing deny or ask rule at the end of its list and names it", () => {
    const settings = MET();
    settings.permissions.deny = ["Bash(curl *)"];
    settings.permissions.ask = [];
    const out = mergeClaudeSettings(settings, FLOOR);
    expect(out.settings.permissions).toEqual({
      allow: ["Bash(pnpm *)"],
      deny: ["Bash(curl *)", "Bash(git push*)", "Read(//**/.env)"],
      ask: ["Bash(rm *)", "Bash(git reset*)"],
    });
    expect(out.missing).toEqual([
      "deny Bash(git push*)",
      "deny Read(//**/.env)",
      "ask Bash(rm *)",
      "ask Bash(git reset*)",
    ]);
  });

  it("never touches allow, even when an allowed rule is one the floor denies: the deny is added beside it", () => {
    const settings = MET();
    settings.permissions.allow = ["Bash(git push*)", "Bash(pnpm *)"];
    settings.permissions.deny = [];
    const out = mergeClaudeSettings(settings, FLOOR);
    expect(out.settings.permissions.allow).toEqual(["Bash(git push*)", "Bash(pnpm *)"]);
    expect(out.settings.permissions.deny).toEqual(["Bash(git push*)", "Read(//**/.env)"]);
  });

  it("counts a required ask rule the app denies as met, and adds a required deny rule the app only asks for", () => {
    const settings = MET();
    settings.permissions.deny = ["Bash(rm *)", "Read(//**/.env)"];
    settings.permissions.ask = ["Bash(git push*)", "Bash(git reset*)"];
    const out = mergeClaudeSettings(settings, FLOOR);
    expect(out.settings.permissions.deny).toEqual([
      "Bash(rm *)",
      "Read(//**/.env)",
      "Bash(git push*)",
    ]);
    expect(out.settings.permissions.ask).toEqual(["Bash(git push*)", "Bash(git reset*)"]);
    expect(out.missing).toEqual(["deny Bash(git push*)"]);
  });

  it("adds the guard's hook group when no group runs the guard on every tool it guards", () => {
    const other = { matcher: "Bash", hooks: [{ type: "command", command: "node x.mjs" }] };
    const narrow = { ...GROUP, matcher: "Bash" };
    for (const PreToolUse of [[], [other], [narrow]]) {
      const settings = { ...MET(), hooks: { PreToolUse } };
      const out = mergeClaudeSettings(settings, FLOOR);
      expect(out.settings.hooks.PreToolUse).toEqual([...PreToolUse, GROUP]);
      expect(out.missing).toEqual([HOOK_LINE]);
    }
  });

  // The guard fails closed only when Claude Code meets both forms, each blocking, in one group that covers every
  // tool: anything weaker is missing, and the app's own group is kept where it is with the full group added after it.
  it.each([
    ["only the exec form", [EXEC]],
    ["only the shell form", [SHELL]],
    ["both forms, onFailure missing on one", [EXEC, { ...SHELL, onFailure: undefined }]],
    ["both forms, onFailure continue on one", [{ ...EXEC, onFailure: "continue" }, SHELL]],
    [
      "both forms, onFailure continue on both",
      [EXEC, SHELL].map((h) => ({ ...h, onFailure: "continue" })),
    ],
    [
      "a shell form that does not end with || exit 2",
      [EXEC, { ...SHELL, command: SHELL.command.replace(" || exit 2", "") }],
    ],
    ["an exec form that runs something other than node", [{ ...EXEC, command: "bash" }, SHELL]],
  ])("treats a group with %s as missing and adds the full group beside it", (_name, hooks) => {
    const weak = { matcher: "Write|Bash|NotebookEdit|MultiEdit|Edit|PowerShell", hooks };
    const settings = { ...MET(), hooks: { PreToolUse: [weak] } };
    const out = mergeClaudeSettings(settings, FLOOR);
    expect(out.settings.hooks.PreToolUse).toEqual([weak, GROUP]);
    expect(out.missing).toEqual([HOOK_LINE]);
  });

  it("counts the two forms split across two groups as missing: one group must hold both", () => {
    const split = [
      { matcher: GROUP.matcher, hooks: [EXEC] },
      { matcher: GROUP.matcher, hooks: [SHELL] },
    ];
    const out = mergeClaudeSettings({ ...MET(), hooks: { PreToolUse: split } }, FLOOR);
    expect(out.settings.hooks.PreToolUse).toEqual([...split, GROUP]);
    expect(out.missing).toEqual([HOOK_LINE]);
  });

  it("leaves a correct group alone, in any tool order, with other hooks beside it, and is idempotent", () => {
    const own = {
      matcher: "Write|Bash|NotebookEdit|MultiEdit|Edit|PowerShell|Read",
      hooks: [{ type: "command", command: "node mine.mjs" }, SHELL, EXEC],
    };
    const settings = { ...MET(), hooks: { PreToolUse: [own] } };
    const first = mergeClaudeSettings(settings, FLOOR);
    expect(first.missing).toEqual([]);
    expect(first.settings).toEqual(settings);
    const weak = { ...MET(), hooks: { PreToolUse: [{ matcher: GROUP.matcher, hooks: [EXEC] }] } };
    const once = mergeClaudeSettings(weak, FLOOR).settings;
    const twice = mergeClaudeSettings(once, FLOOR);
    expect(twice.missing).toEqual([]);
    expect(twice.settings).toEqual(once);
  });

  it("builds the floor into empty settings and keeps the app's other keys and hook events", () => {
    const out = mergeClaudeSettings({ env: { A: "1" }, hooks: { PostToolUse: [GROUP] } }, FLOOR);
    expect(out.settings).toEqual({
      env: { A: "1" },
      hooks: { PostToolUse: [GROUP], PreToolUse: [GROUP] },
      permissions: { deny: [...FLOOR.permissions.deny], ask: [...FLOOR.permissions.ask] },
    });
    expect(out.settings.permissions).not.toHaveProperty("allow");
  });

  it("never mutates its input", () => {
    const settings = {
      permissions: { allow: ["X"], deny: [], ask: [] },
      hooks: { PreToolUse: [] },
    };
    const before = JSON.stringify(settings);
    mergeClaudeSettings(settings, FLOOR);
    expect(JSON.stringify(settings)).toBe(before);
  });

  // The rule over many shapes: whatever an app holds, the output keeps every rule it had in the same order, allow
  // is the same list, and the floor's deny rules are all present.
  it("never loosens: a sweep over generated settings", () => {
    const pool = [
      "Bash(git push*)",
      "Read(//**/.env)",
      "Bash(rm *)",
      "Bash(git reset*)",
      "Bash(curl *)",
      "Edit(x)",
    ];
    // Weaker guard groups, an unrelated one and the full one: only the full group counts as present (L3).
    const groups = [
      GROUP,
      { matcher: GROUP.matcher, hooks: [EXEC] },
      { matcher: GROUP.matcher, hooks: [SHELL] },
      { matcher: GROUP.matcher, hooks: [EXEC, { ...SHELL, onFailure: "continue" }] },
      { matcher: "Bash", hooks: [EXEC, SHELL] },
      { matcher: "Bash", hooks: [{ type: "command", command: "node x.mjs" }] },
    ];
    // Park-Miller: every product stays below 2^53, so no low bits are lost (the old multiplier overflowed).
    let seed = 7;
    const next = () => (seed = (seed * 48_271) % 2_147_483_647) / 2_147_483_647;
    const pick = <T>(list: readonly T[]) => list.filter(() => next() < 0.4);
    for (let i = 0; i < 1000; i++) {
      const allow = next() < 0.8 ? { allow: pick(pool) } : {};
      const settings = {
        ...(next() < 0.5 ? { env: { A: String(i) } } : {}),
        permissions: { ...allow, deny: pick(pool), ask: pick(pool) },
        hooks: { PreToolUse: pick(groups), ...(next() < 0.3 ? { PostToolUse: [GROUP] } : {}) },
      };
      const before = JSON.stringify(settings);
      const { settings: out, missing } = mergeClaudeSettings(settings, FLOOR);
      expect(JSON.stringify(settings)).toBe(before);
      if ("allow" in allow) expect(out.permissions.allow).toEqual(allow.allow);
      else expect(out.permissions).not.toHaveProperty("allow");
      expect(out.permissions.deny.slice(0, settings.permissions.deny.length)).toEqual(
        settings.permissions.deny,
      );
      expect(out.permissions.ask.slice(0, settings.permissions.ask.length)).toEqual(
        settings.permissions.ask,
      );
      for (const rule of FLOOR.permissions.deny) expect(out.permissions.deny).toContain(rule);
      for (const rule of FLOOR.permissions.ask)
        expect([...out.permissions.deny, ...out.permissions.ask]).toContain(rule);
      expect(out.hooks.PreToolUse.slice(0, settings.hooks.PreToolUse.length)).toEqual(
        settings.hooks.PreToolUse,
      );
      const full = settings.hooks.PreToolUse.includes(GROUP);
      expect(out.hooks.PreToolUse.length).toBe(settings.hooks.PreToolUse.length + (full ? 0 : 1));
      expect(missing.includes(HOOK_LINE)).toBe(!full);
      if ("env" in settings) expect(out).toHaveProperty("env", settings.env);
      if ("PostToolUse" in settings.hooks) expect(out.hooks).toHaveProperty("PostToolUse", [GROUP]);
      // A second merge finds nothing left to add.
      expect(mergeClaudeSettings(out, FLOOR).missing).toEqual([]);
    }
  });
});

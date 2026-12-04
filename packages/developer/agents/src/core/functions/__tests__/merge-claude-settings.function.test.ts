/**
 * Stackra file contract:
 * Purpose: unit tests of `mergeClaudeSettings`, the rule that `stackra agents sync` never loosens an app's permission
 *          lists (loop 1 step 6, item 3): it adds the floor's missing deny and ask rules and the guard's hook group,
 *          never removes or reorders a rule an app holds, never touches `allow` and never adds an allow rule, counts
 *          a required ask rule an app keeps under deny as met (deny is stricter), and leaves its input untouched. A
 *          generated sweep holds the same properties over many settings shapes.
 * Boundary: test only; pure values.
 * Runtime: node (vitest)
 * Governing contract: Stackra ADR 0293 (the agent permission tiers); ADR 0022 (test placement); STA-3268.
 */
import { describe, expect, it } from "@stackra/testing";

import { mergeClaudeSettings } from "#core/functions/merge-claude-settings.function";
import type { ClaudeSettingsFloor } from "#core/types/claude-settings-floor.type";

/** The guard's group, as the kit's floor names it. */
const GROUP = {
  matcher: "Bash|PowerShell|Edit|Write|MultiEdit|NotebookEdit",
  hooks: [
    {
      type: "command",
      command: "node",
      args: ["${CLAUDE_PROJECT_DIR}/.agents/hooks/guard.mjs"],
      timeout: 5,
      onFailure: "block",
    },
  ],
};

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
      expect(out.missing).toEqual([`hook ${GROUP.matcher} runs .agents/hooks/guard.mjs`]);
    }
    const shellForm = {
      matcher: "Write|Bash|NotebookEdit|MultiEdit|Edit|PowerShell",
      hooks: [
        {
          type: "command",
          command: 'command node "$CLAUDE_PROJECT_DIR/.agents/hooks/guard.mjs" || exit 2',
        },
      ],
    };
    expect(
      mergeClaudeSettings({ ...MET(), hooks: { PreToolUse: [shellForm] } }, FLOOR).missing,
    ).toEqual([]);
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
    let seed = 7;
    const next = () => (seed = (seed * 1_103_515_245 + 12_345) % 2 ** 31) / 2 ** 31;
    const pick = () => pool.filter(() => next() < 0.4);
    for (let i = 0; i < 500; i++) {
      const settings = {
        permissions: { allow: pick(), deny: pick(), ask: pick() },
        hooks: { PreToolUse: next() < 0.5 ? [GROUP] : [] },
      };
      const { settings: out } = mergeClaudeSettings(settings, FLOOR);
      expect(out.permissions.allow).toEqual(settings.permissions.allow);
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
    }
  });
});

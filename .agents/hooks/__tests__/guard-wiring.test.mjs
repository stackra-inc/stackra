/**
 * Stackra file contract:
 * Purpose: tests of how core wires its agent hooks after Figentra Flow left (2026-12-04): the template's agent guard
 *          (guard.mjs) on Bash and the file-writing tools, core's guard-bash.mjs on Bash, guard-paths.mjs on the read
 *          tools and the writes (so a secret file or the secrets inbox stays unreadable through Read, Grep and Glob),
 *          the report, hint and context hooks on their events, and no trace of the Flow guard bundle, its OpenCode
 *          plugin, flow.config.json or the plan gate.
 * Boundary: reads .claude/settings.json and the repository's file list; runs each hook once with a payload on stdin.
 * Runtime: node (`node --test .agents/hooks/__tests__/*.test.mjs`, which `pnpm test:hooks` runs)
 * Governing contract: Stackra ADR 0293 (the agent permission tiers); ADR 0257 (the secrets inbox); the owner's
 *                     ruling of 2026-12-04 (Flow and the spec gate retired; the questionnaire rule stays written).
 */
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

/** The repository root: three levels above this folder. */
const ROOT = fileURLToPath(new URL("../../../", import.meta.url));
const settings = JSON.parse(readFileSync(join(ROOT, ".claude/settings.json"), "utf8"));

/** The hook scripts (repo-relative) every hook group of `event` runs for `tool`, in order. */
function scripts(event, tool) {
  const out = [];
  for (const group of settings.hooks?.[event] ?? []) {
    // No matcher means every call of the event; a matcher is an anchored alternation of tool names.
    if (group.matcher && !new RegExp(`^(?:${group.matcher})$`).test(tool)) continue;
    for (const hook of group.hooks ?? []) {
      const m = /\.agents\/hooks\/[\w.-]+\.mjs/.exec(
        [hook.command, ...(hook.args ?? [])].join(" "),
      );
      if (m && !out.includes(m[0])) out.push(m[0]);
    }
  }
  return out;
}

/** The decision one hook script gives a PreToolUse payload: deny, ask, or allow (it printed nothing). */
function decision(script, tool, input) {
  const r = spawnSync(process.execPath, [join(ROOT, script)], {
    input: JSON.stringify({
      hook_event_name: "PreToolUse",
      tool_name: tool,
      tool_input: input,
      cwd: ROOT,
    }),
    encoding: "utf8",
    env: { ...process.env, CLAUDE_PROJECT_DIR: ROOT },
  });
  if (r.status === 2) return "deny";
  return r.stdout.trim() ? JSON.parse(r.stdout).hookSpecificOutput.permissionDecision : "allow";
}

/** The strictest decision of every PreToolUse hook that runs for the call, as Claude Code combines them. */
function combined(tool, input) {
  const rank = { allow: 0, ask: 1, deny: 2 };
  return scripts("PreToolUse", tool)
    .map((s) => decision(s, tool, input))
    .reduce((a, b) => (rank[b] > rank[a] ? b : a), "allow");
}

test("the agent guard, guard-bash and guard-paths run on their tools; the Flow bundle runs nowhere", () => {
  assert.deepEqual(scripts("PreToolUse", "Bash"), [
    ".agents/hooks/guard.mjs",
    ".agents/hooks/guard-bash.mjs",
  ]);
  for (const tool of ["Write", "Edit", "MultiEdit", "NotebookEdit"])
    assert.deepEqual(scripts("PreToolUse", tool), [
      ".agents/hooks/guard.mjs",
      ".agents/hooks/guard-paths.mjs",
    ]);
  for (const tool of ["Read", "Grep", "Glob"])
    assert.deepEqual(scripts("PreToolUse", tool), [".agents/hooks/guard-paths.mjs"]);
  assert.deepEqual(scripts("PostToolUse", "Write"), [".agents/hooks/post-write-checks.mjs"]);
  assert.deepEqual(scripts("UserPromptSubmit", ""), [".agents/hooks/prompt-hints.mjs"]);
  assert.deepEqual(scripts("SessionStart", ""), [".agents/hooks/session-context.mjs"]);
  for (const event of Object.keys(settings.hooks))
    for (const tool of ["Bash", "Write", "Read", ""])
      for (const s of scripts(event, tool)) assert.ok(existsSync(join(ROOT, s)), `${s} exists`);
  const text = JSON.stringify(settings.hooks);
  assert.doesNotMatch(text, /fflow/, "no hook runs the Flow guard bundle");
  // Every PreToolUse guard fails closed: a guard Claude Code cannot start, or one that times out, blocks the call.
  for (const group of settings.hooks.PreToolUse)
    for (const hook of group.hooks)
      assert.equal(hook.onFailure, "block", `${hook.command} ${hook.args ?? ""} blocks on failure`);
});

test("the Flow guard bundle, its OpenCode plugin, its configuration and the plan gate are gone", () => {
  for (const gone of [
    ".agents/hooks/fflow-guard.mjs",
    ".claude/hooks/fflow-guard.mjs",
    ".opencode/plugins/fflow-guard.mjs",
    "flow.config.json",
    ".agents/hooks/__tests__/plan-gate.test.mjs",
  ])
    assert.ok(!existsSync(join(ROOT, gone)), `${gone} is removed`);
  const rules = readFileSync(join(ROOT, ".agents/hooks/_rules.mjs"), "utf8");
  assert.doesNotMatch(
    rules,
    /decidePlanGate|spec-gate\.mjs|\.agents\/specs/,
    "_rules.mjs reads no spec",
  );
  assert.ok(
    existsSync(join(ROOT, ".opencode/plugins/agent-guard/index.mjs")),
    "the OpenCode agent guard",
  );
});

test("a secret file or the secrets inbox is refused through Read, Grep and Glob", () => {
  const inbox = join(homedir(), "Secrets-inbox");
  for (const [tool, input] of [
    ["Read", { file_path: ".env" }],
    ["Read", { file_path: "apps/console/.dev.vars" }],
    ["Read", { file_path: "certs/server.pem" }],
    ["Read", { file_path: join(inbox, "a.env") }],
    ["Grep", { pattern: "TOKEN", path: inbox }],
    ["Grep", { pattern: "TOKEN", path: homedir() }],
    ["Glob", { pattern: "**/*", path: inbox }],
  ])
    assert.equal(combined(tool, input), "deny", `${tool} ${JSON.stringify(input)}`);
  assert.equal(
    combined("Read", { file_path: ".env.example" }),
    "allow",
    "an example holds names only",
  );
  assert.equal(combined("Read", { file_path: "README.md" }), "allow");
});

test("the bot wrappers, the reviewer identity and home listings keep the denies the Flow bundle gave", () => {
  for (const command of [
    "pnpm bot:gh -- pr merge 12 --squash",
    "pnpm bot:gh -- pr edit 1 --add-label owner-approved",
    "pnpm bot:review 12",
    "ls -R ~",
    "grep -r TOKEN ~",
    "cat ~/Secrets-inbo?/X",
    "cat .infisical/credentials",
    "echo x | xargs eval",
  ])
    assert.equal(combined("Bash", { command }), "deny", command);
  // The plan gate is retired: a source file is written without a spec folder.
  assert.equal(
    combined("Write", { file_path: "packages/core/x/src/index.ts", content: "x" }),
    "allow",
  );
  assert.equal(combined("Bash", { command: "git status" }), "allow");
});

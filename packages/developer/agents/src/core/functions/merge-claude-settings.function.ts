/**
 * Stackra file contract:
 * Purpose: `mergeClaudeSettings(current, floor)`, the one way `stackra agents sync` changes a repository's
 *          `.claude/settings.json`: it adds what the kit's floor requires and the file lacks, and nothing else.
 *          - A floor deny rule the file does not deny is appended to `permissions.deny`.
 *          - A floor ask rule the file neither asks for nor denies is appended to `permissions.ask` (a rule the app
 *            denies is stricter than an ask, so it is met).
 *          - The floor's hook groups are appended to `hooks.PreToolUse` when no group there runs the guard on every
 *            tool the floor's group names.
 *          It never removes, reorders or rewrites a rule or a hook the file holds, never reads or writes
 *          `permissions.allow` and never adds an allow rule, so it can only make a repository stricter.
 * Boundary: pure; returns a new object and leaves `current` untouched. Every other key of the file is kept as it is.
 * Runtime: isomorphic
 * Governing contract: Stackra ADR 0293 (the agent permission tiers); loop 1 step 6 (STA-3268: agents sync never
 *                     loosens an app's permission lists).
 */
import { GUARD_TARGET } from "#core/constants/guard-target.constant";
import type { ClaudeHookGroup } from "#core/types/claude-hook-group.type";
import type { ClaudeSettings } from "#core/types/claude-settings.type";
import type { ClaudeSettingsFloor } from "#core/types/claude-settings-floor.type";
import type { ClaudeSettingsMerge } from "#core/types/claude-settings-merge.type";

/** A plain object, else an empty one: a missing or malformed block is rebuilt from the floor, never trusted. */
const objectOf = (value: unknown): Record<string, unknown> =>
  value !== null && typeof value === "object" && !Array.isArray(value)
    ? { ...(value as Record<string, unknown>) }
    : {};

/** A list's string items, in order; anything else is kept out of the comparison but not out of the file. */
const listOf = (value: unknown): unknown[] =>
  Array.isArray(value) ? [...(value as unknown[])] : [];

/** The tool names a matcher names (`Bash|Write` gives Bash and Write). */
const toolsOf = (matcher: unknown): Set<string> =>
  new Set(typeof matcher === "string" ? matcher.split("|").map((t) => t.trim()) : []);

/** Whether a hook entry runs the delivered guard, in exec form (`args`) or shell form (`command`). */
const runsGuard = (hook: unknown): boolean => {
  const h = objectOf(hook);
  const words = [h["command"], ...listOf(h["args"])].filter(
    (w): w is string => typeof w === "string",
  );
  return words.some((w) => w.includes(GUARD_TARGET));
};

/** Whether some group of `groups` runs the guard on every tool `wanted` names. */
const covered = (groups: readonly unknown[], wanted: ClaudeHookGroup): boolean => {
  const need = toolsOf(wanted.matcher);
  return groups.some((group) => {
    const g = objectOf(group);
    const have = toolsOf(g["matcher"]);
    return [...need].every((t) => have.has(t)) && listOf(g["hooks"]).some(runsGuard);
  });
};

/**
 * Merges the kit's floor into a repository's Claude Code settings, adding only.
 *
 * @param current - the parsed `.claude/settings.json` (an empty object when the file is missing).
 * @param floor - the kit's required hook groups and deny and ask rules.
 * @returns the merged settings and one line for each addition; `missing` is empty when nothing was added.
 * @example
 * const { settings, missing } = mergeClaudeSettings(JSON.parse(text), floor);
 * if (missing.length > 0) writeFileSync(path, `${JSON.stringify(settings, null, 2)}\n`);
 */
export function mergeClaudeSettings(
  current: Readonly<Record<string, unknown>>,
  floor: ClaudeSettingsFloor,
): ClaudeSettingsMerge {
  const missing: string[] = [];
  const permissions = objectOf(current["permissions"]);
  const deny = listOf(permissions["deny"]);
  const ask = listOf(permissions["ask"]);
  for (const rule of floor.permissions.deny)
    if (!deny.includes(rule)) {
      deny.push(rule);
      missing.push(`deny ${rule}`);
    }
  for (const rule of floor.permissions.ask)
    if (!ask.includes(rule) && !deny.includes(rule)) {
      ask.push(rule);
      missing.push(`ask ${rule}`);
    }
  const hooks = objectOf(current["hooks"]);
  const pre = listOf(hooks["PreToolUse"]);
  for (const group of floor.hooks.PreToolUse)
    if (!covered(pre, group)) {
      pre.push(structuredClone(group));
      missing.push(`hook ${group.matcher} runs ${GUARD_TARGET}`);
    }
  // Only the lists the floor governs are replaced; `allow` and every other key keep their value and their place.
  const settings = {
    ...current,
    permissions: { ...permissions, deny, ask },
    hooks: { ...hooks, PreToolUse: pre },
  } as ClaudeSettings;
  return { settings, missing };
}

/**
 * Stackra file contract:
 * Purpose: `applySettingsFloor(root, check, out)`, how `stackra agents sync` holds a repository's
 *          `.claude/settings.json` to the kit's floor (`assets/claude/required-settings.yaml`): it merges in the
 *          missing deny and ask rules and the guard's hook group with `mergeClaudeSettings`, which only adds, and
 *          writes the file only when something was missing. A missing file is created from the floor alone (no allow
 *          rule). With `check` it writes nothing and reports what is missing as drift, which fails
 *          `stackra agents check`.
 *          - `disableAllHooks: true` in `.claude/settings.json` or `.claude/settings.local.json` turns every hook off,
 *            the guard included. It is reported as drift in both modes (so `check` fails) and never removed: the fix
 *            is by hand. `settings.local.json` is only read, never written.
 *          - A symbolic link at `.claude/` or `.claude/settings.json` is a conflict, and nothing is written through it
 *            (a linked file could be a user-level settings file).
 *          - A file whose `permissions`, `permissions.deny`, `permissions.ask`, `hooks` or `hooks.PreToolUse` has the
 *            wrong shape is broken and left alone, so a value the developer wrote is never replaced by the floor's.
 * Boundary: reads the floor asset, `.claude/settings.json` and `.claude/settings.local.json`; writes only
 *           `.claude/settings.json`, as two-space JSON (a formatter may reflow it after). A file that is not a JSON
 *           object is broken and left alone.
 * Runtime: node
 * Governing contract: Stackra ADR 0293 (the agent permission tiers); loop 1 step 6 (STA-3268: agents sync never
 *                     loosens an app's permission lists; review findings M1, M2 and L1).
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { mergeClaudeSettings } from "#core/functions/merge-claude-settings.function";
import type { AgentProjection } from "#core/types/agent-projection.type";
import { readSettingsFloor } from "#node/functions/read-settings-floor.function";
import { refuseLinks } from "#node/functions/refuse-links.function";

/** The settings file, repository-relative. */
const SETTINGS = ".claude/settings.json";

/** The developer's local settings, repository-relative: read for `disableAllHooks`, never written. */
const LOCAL = ".claude/settings.local.json";

/** How many of the missing items a drift line names before it counts the rest. */
const SHOWN = 3;

/** Whether `value` is a plain object. */
const isObject = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === "object" && !Array.isArray(value);

/** The first block of `data` the merge governs whose shape is wrong, as a message, or undefined when all are right. */
const wrongShape = (data: Record<string, unknown>): string | undefined => {
  const { permissions, hooks } = data;
  if (permissions !== undefined && !isObject(permissions)) return "permissions must be an object";
  if (isObject(permissions))
    for (const list of ["deny", "ask"])
      if (permissions[list] !== undefined && !Array.isArray(permissions[list]))
        return `permissions.${list} must be a list`;
  if (hooks !== undefined && !isObject(hooks)) return "hooks must be an object";
  if (isObject(hooks) && hooks["PreToolUse"] !== undefined && !Array.isArray(hooks["PreToolUse"]))
    return "hooks.PreToolUse must be a list";
  return undefined;
};

/** Reports `disableAllHooks: true` in `data`, the parsed `file`, as drift. */
const reportDisabledHooks = (file: string, data: unknown, out: AgentProjection): void => {
  if (isObject(data) && data["disableAllHooks"] === true)
    out.drift.push(
      `${file}: disableAllHooks is true, so no hook runs, the agent guard included; remove the key by hand`,
    );
};

/**
 * Merges the kit's floor into `.claude/settings.json`, or with `check` reports what it lacks.
 *
 * @param root - the repository's root (its `.claude/` folder exists).
 * @param check - write nothing; report drift.
 * @param out - the run's record, appended to.
 * @example
 * applySettingsFloor("/app", true, out); // out.drift: [".claude/settings.json: 2 required … missing: deny …"]
 */
export function applySettingsFloor(root: string, check: boolean, out: AgentProjection): void {
  if (refuseLinks(root, [".claude", SETTINGS], out)) return;
  const floor = readSettingsFloor();
  if (typeof floor === "string") {
    out.broken.push(floor);
    return;
  }
  const local = join(root, LOCAL);
  if (existsSync(local))
    try {
      reportDisabledHooks(LOCAL, JSON.parse(readFileSync(local, "utf8")) as unknown, out);
    } catch (error) {
      // Drift, not broken: the developer's own file must not fail an install, but check still fails on it.
      out.drift.push(
        `${LOCAL}: ${(error as Error).message}, so whether it turns hooks off cannot be read; fix it by hand`,
      );
    }
  const path = join(root, SETTINGS);
  let current: Record<string, unknown> = {};
  if (existsSync(path)) {
    let data: unknown;
    try {
      data = JSON.parse(readFileSync(path, "utf8")) as unknown;
    } catch (error) {
      out.broken.push(`${SETTINGS}: ${(error as Error).message}`);
      return;
    }
    if (!isObject(data)) {
      out.broken.push(`${SETTINGS}: it must hold a JSON object`);
      return;
    }
    const shape = wrongShape(data);
    if (shape !== undefined) {
      out.broken.push(
        `${SETTINGS}: ${shape}; fix it by hand (stackra agents sync leaves the file alone)`,
      );
      return;
    }
    reportDisabledHooks(SETTINGS, data, out);
    current = data;
  }
  const { settings, missing } = mergeClaudeSettings(current, floor);
  if (missing.length === 0) {
    out.ok += 1;
    return;
  }
  if (check) {
    const more = missing.length > SHOWN ? `; and ${missing.length - SHOWN} more` : "";
    out.drift.push(
      `${SETTINGS}: ${missing.length} thing(s) the agent kit requires are missing: ${missing.slice(0, SHOWN).join("; ")}${more}`,
    );
    return;
  }
  writeFileSync(path, `${JSON.stringify(settings, null, 2)}\n`);
  out.written.push(SETTINGS);
}

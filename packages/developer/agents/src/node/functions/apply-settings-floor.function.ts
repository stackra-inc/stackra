/**
 * Stackra file contract:
 * Purpose: `applySettingsFloor(root, check, out)`, how `stackra agents sync` holds a repository's
 *          `.claude/settings.json` to the kit's floor (`assets/claude/required-settings.yaml`): it merges in the
 *          missing deny and ask rules and the guard's hook group with `mergeClaudeSettings`, which only adds, and
 *          writes the file only when something was missing. A missing file is created from the floor alone (no allow
 *          rule). With `check` it writes nothing and reports what is missing as drift, which fails
 *          `stackra agents check`.
 * Boundary: reads the floor asset and `.claude/settings.json`; writes only that file, as two-space JSON (a formatter
 *           may reflow it after). A file that is not a JSON object is broken and left alone.
 * Runtime: node
 * Governing contract: Stackra ADR 0293 (the agent permission tiers); loop 1 step 6 (STA-3268: agents sync never
 *                     loosens an app's permission lists).
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { mergeClaudeSettings } from "#core/functions/merge-claude-settings.function";
import type { AgentProjection } from "#core/types/agent-projection.type";
import { readSettingsFloor } from "#node/functions/read-settings-floor.function";

/** The settings file, repository-relative. */
const SETTINGS = ".claude/settings.json";

/** How many of the missing items a drift line names before it counts the rest. */
const SHOWN = 3;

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
  const floor = readSettingsFloor();
  if (typeof floor === "string") {
    out.broken.push(floor);
    return;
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
    if (data === null || typeof data !== "object" || Array.isArray(data)) {
      out.broken.push(`${SETTINGS}: it must hold a JSON object`);
      return;
    }
    current = data as Record<string, unknown>;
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

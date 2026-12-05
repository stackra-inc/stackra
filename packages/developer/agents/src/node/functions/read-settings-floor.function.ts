/**
 * Stackra file contract:
 * Purpose: `readSettingsFloor()`, the kit's required Claude Code settings read from the package's
 *          `assets/claude/required-settings.yaml` and checked: a `hooks.PreToolUse` list of groups (each a string
 *          `matcher` and a list of hooks with a string `type` and `command`) and `permissions.deny` and
 *          `permissions.ask` lists of strings. Anything else in the file is ignored; an `allow` list is refused,
 *          because the floor may only tighten.
 * Boundary: reads one asset; returns the floor or a string that says what is wrong with it.
 * Runtime: node
 * Governing contract: Stackra ADR 0293 (the agent permission tiers); loop 1 step 6 (STA-3268).
 */
import { readFileSync } from "node:fs";

import { parse } from "yaml";

import type { ClaudeSettingsFloor } from "#core/types/claude-settings-floor.type";
import { kitAssetPath } from "#node/functions/kit-asset-path.function";

/** The asset, under `assets/`. */
const ASSET = "claude/required-settings.yaml";

/** Whether `value` is a list of strings. */
const strings = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((v) => typeof v === "string");

/** Whether `value` is a hook group the floor may add. */
const group = (value: unknown): boolean => {
  const g = value as { matcher?: unknown; hooks?: unknown } | null;
  return (
    g !== null &&
    typeof g === "object" &&
    typeof g.matcher === "string" &&
    Array.isArray(g.hooks) &&
    g.hooks.length > 0 &&
    g.hooks.every(
      (h: { type?: unknown; command?: unknown } | null) =>
        h !== null &&
        typeof h === "object" &&
        typeof h.type === "string" &&
        typeof h.command === "string",
    )
  );
};

/**
 * Reads and checks the kit's settings floor.
 *
 * @returns the floor, or a message naming the asset and what is wrong.
 * @example
 * const floor = readSettingsFloor();
 * if (typeof floor === "string") out.broken.push(floor);
 */
export function readSettingsFloor(): ClaudeSettingsFloor | string {
  let data: { hooks?: { PreToolUse?: unknown }; permissions?: Record<string, unknown> } | undefined;
  try {
    data = parse(readFileSync(kitAssetPath(ASSET), "utf8")) as typeof data;
  } catch (error) {
    return `@stackra/agents assets/${ASSET}: ${(error as Error).message}`;
  }
  const pre = data?.hooks?.PreToolUse;
  const permissions = data?.permissions;
  if (!Array.isArray(pre) || pre.length === 0 || !pre.every(group))
    return `@stackra/agents assets/${ASSET}: hooks.PreToolUse must be a non-empty list of hook groups`;
  if (!permissions || !strings(permissions["deny"]) || !strings(permissions["ask"]))
    return `@stackra/agents assets/${ASSET}: permissions.deny and permissions.ask must be lists of strings`;
  if ("allow" in permissions)
    return `@stackra/agents assets/${ASSET}: the floor may not hold allow rules; it only tightens`;
  return {
    hooks: { PreToolUse: pre as ClaudeSettingsFloor["hooks"]["PreToolUse"] },
    permissions: { deny: permissions["deny"], ask: permissions["ask"] },
  };
}

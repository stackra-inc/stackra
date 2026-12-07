/**
 * Stackra file contract:
 * Purpose: `checkOpenCodeGuard(root, out)`, how `stackra agents check` (and sync) tells whether OpenCode runs the agent
 *          guard. OpenCode loads every plugin under `.opencode/plugins/` (and the older `.opencode/plugin/`); the
 *          guard is wired when one of those plugin files (`.js`, `.mjs`, `.cjs` or `.ts`, at the top or one folder
 *          down, such as the template's `.opencode/plugins/guard/index.mjs`) names `.agents/hooks/guard.mjs`. When
 *          none does, it reports drift. Sync does not write the plugin; `stackra agents setup --target opencode` does
 *          (the kit ships it as `assets/opencode/guard-plugin.mjs`, STA-3624), so the drift names that command.
 * Boundary: reads the plugin folders only; appends to `out.drift`. The caller runs it only where OpenCode is set up
 *           (`.opencode/`, `opencode.json` or `opencode.jsonc`).
 * Runtime: node
 * Governing contract: Stackra ADR 0293 (the agent permission tiers); loop 1 step 6 (STA-3268, review finding M5);
 *                     STA-3624 (the fix is `stackra agents setup --target opencode`).
 */
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

import { GUARD_TARGET } from "#core/constants/guard-target.constant";
import type { AgentProjection } from "#core/types/agent-projection.type";

/** The folders OpenCode loads plugins from, repository-relative. */
const PLUGIN_DIRS = [".opencode/plugins", ".opencode/plugin"];

/** A plugin file OpenCode can load. */
const PLUGIN_FILE = /\.(?:c|m)?js$|\.ts$/;

/** The plugin files under `dir`: its own, and those one folder down. */
const pluginFiles = (dir: string): string[] => {
  const files: string[] = [];
  for (const entry of readdirSync(dir)) {
    const path = join(dir, entry);
    const stat = statSync(path, { throwIfNoEntry: false });
    if (stat?.isFile() && PLUGIN_FILE.test(entry)) files.push(path);
    else if (stat?.isDirectory())
      for (const inner of readdirSync(path))
        if (
          PLUGIN_FILE.test(inner) &&
          statSync(join(path, inner), { throwIfNoEntry: false })?.isFile()
        )
          files.push(join(path, inner));
  }
  return files;
};

/**
 * Reports drift when no OpenCode plugin runs the agent guard.
 *
 * @param root - the repository's root, where OpenCode is set up.
 * @param out - the run's record, appended to.
 * @example
 * checkOpenCodeGuard("/app", out); // out.drift: [".opencode/plugins: no OpenCode plugin runs …"] when none does
 */
export function checkOpenCodeGuard(root: string, out: AgentProjection): void {
  const wired = PLUGIN_DIRS.map((dir) => join(root, dir))
    .filter((dir) => existsSync(dir) && statSync(dir).isDirectory())
    .flatMap(pluginFiles)
    .some((file) => readFileSync(file, "utf8").includes(GUARD_TARGET));
  if (wired) out.ok += 1;
  else
    out.drift.push(
      `.opencode/plugins: no OpenCode plugin runs ${GUARD_TARGET}, so OpenCode calls are not guarded; run \`stackra agents setup --target opencode\` to add the guard plugin (.opencode/plugins/guard/)`,
    );
}

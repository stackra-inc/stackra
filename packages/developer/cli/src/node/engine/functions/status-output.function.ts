/**
 * Stackra file contract:
 * Purpose: `statusOutput(tool, args)`, the output of one read-only status tool (`lsof`, `ps`) the engine and dev
 *          session checks run, from its absolute system place (`SYSTEM_TOOLS`), or "" when it is in none of them, does
 *          not start or fails, so a missing tool reads as "cannot be told" and the check refuses.
 * Boundary: never resolves the tool through `PATH` (re-review residual); runs it without a shell, with a 5 s limit; it
 *           starts and stops nothing of its own.
 * Runtime: node
 * Governing contract: amendment 2026-12-04 loop 1, step 5; STA-3299 (review M1, re-review).
 */
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";

import { SYSTEM_TOOLS } from "#node/engine/constants/system-tools.constant";

/**
 * A read-only status tool's output.
 *
 * @param tool - `lsof` or `ps`.
 * @param args - its arguments, never parsed by a shell.
 * @param exists - whether a path exists (`existsSync`); replaced in tests.
 * @returns its standard output, or "" when it is absent, does not start or fails.
 * @example
 * statusOutput("ps", ["-o", "ppid=", "-p", "123"]); // "    1\n"
 */
export function statusOutput(
  tool: keyof typeof SYSTEM_TOOLS,
  args: string[],
  exists: (path: string) => boolean = existsSync,
): string {
  const command = SYSTEM_TOOLS[tool].find((path) => exists(path));
  if (command === undefined) return "";
  const result = spawnSync(command, args, { encoding: "utf8", timeout: 5000 });
  return result.status === 0 ? result.stdout : "";
}

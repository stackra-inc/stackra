/**
 * Stackra file contract:
 * Purpose: `devFactsOf(cwd)`, the dev facts `stackra dev` wrote at the workspace root around `cwd`
 *          (`.stackra/dev/ports.json`), parsed, or undefined when there is no file or it cannot be read. The one
 *          reader behind the gateway port (`resolveTool`), the dev Postgres address (`factsDatabaseUrl`) and the live
 *          dev session check (`engineAppRunning`).
 * Boundary: reads one file and never writes; a broken file reads as no file, since `stackra dev` checked it before it
 *           wrote it. The file stays after `stackra dev` stops, so its presence alone never proves a running session.
 * Runtime: node
 * Governing contract: ADR 0296 (decision 1: the dev facts); STA-3299.
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { DEV_FACTS_FILE } from "#node/constants/dev-facts-file.constant";
import { workspaceRoot } from "#node/functions/workspace-root.function";
import type { DevFactsSlice } from "#node/types/dev-facts-slice.type";

/**
 * The dev facts around `cwd`.
 *
 * @param cwd - a folder inside the workspace (a member root).
 * @returns the parsed facts, or undefined when there are none.
 * @example
 * devFactsOf("/repo/services/shop")?.infra?.gateway?.port; // 4000
 */
export function devFactsOf(cwd: string): DevFactsSlice | undefined {
  const file = join(workspaceRoot(cwd), DEV_FACTS_FILE);
  if (!existsSync(file)) return undefined;
  try {
    const facts = JSON.parse(readFileSync(file, "utf8")) as unknown;
    return typeof facts === "object" && facts !== null ? (facts as DevFactsSlice) : undefined;
  } catch {
    // A file broken since `stackra dev` checked it holds nothing.
    return undefined;
  }
}

/**
 * Stackra file contract:
 * Purpose: `devServiceRuntime(cwd)`, where `stackra dev` runs the services at `cwd`, from runway.yaml: the member's own
 *          runway (when `cwd` is a member) over the workspace root's, read by Runway's `devServiceRuntimeOf`.
 *          `DevServiceRuntime.Worker` (the dev environment sends services to `cloudflare-workers`) runs them on local
 *          workerd with no Docker; anything else keeps the self-hosted service runtime and its dev compose.
 * Boundary: reads at most two files and never throws: a missing or unparsable runway reads as none, so the engine path
 *           (today's behaviour) is kept and Runway's own check reports the file.
 * Runtime: node
 * Governing contract: ADR 0542 (decisions 1 and 2); STA-3294 (Q10).
 */
import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";

import { devServiceRuntimeOf } from "@stackra/runway";
import type { DevServiceRuntime } from "@stackra/runway";
import { parse } from "yaml";

import { workspaceRoot } from "#node/functions/workspace-root.function";

/** The parsed runway.yaml in `folder`, or undefined when there is none or it does not parse. */
function runwayIn(folder: string): unknown {
  const file = join(folder, "runway.yaml");
  if (!existsSync(file)) return undefined;
  try {
    return parse(readFileSync(file, "utf8")) as unknown;
  } catch {
    return undefined;
  }
}

/**
 * The dev runtime of the services at `cwd`.
 *
 * @param cwd - where `stackra dev` runs: a member folder or the workspace root.
 * @example
 * devServiceRuntime("/work/acme/services/example"); // "worker" when dev sends services to cloudflare-workers
 */
export function devServiceRuntime(cwd: string): DevServiceRuntime {
  const root = workspaceRoot(cwd);
  const own = resolve(cwd) === resolve(root) ? undefined : runwayIn(cwd);
  return devServiceRuntimeOf(own, runwayIn(root));
}

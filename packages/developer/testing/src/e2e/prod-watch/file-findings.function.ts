/**
 * Stackra file contract:
 * Purpose: `fileFindings(options)`, the end of a production watch run (STA-3695): reads the findings file the run's
 *          specs appended to (`appendFaults`), keeps the lines written since the run started, groups them by signature
 *          (`dedupeFaults`, leaving the quieted faults out) and files each group through the tracker (`fileFaults`):
 *          a new fault opens one issue, a repeat comments on the open one. A member app calls it from the prod config's
 *          `globalTeardown`, so every scheduled or after-deploy run alerts the same way.
 * Boundary: reads one file; a missing file means a clean run. A line that does not parse is skipped, so one torn write
 *           never stops the alerts of the rest. Calls the tracker only; writes nothing itself.
 * Runtime: node
 * Governing contract: STA-3695.
 */
import { existsSync, readFileSync } from "node:fs";

import { dedupeFaults } from "#e2e/prod-watch/dedupe-faults.function";
import type { FaultTracker } from "#e2e/prod-watch/fault-tracker.type";
import { fileFaults } from "#e2e/prod-watch/file-faults.function";
import type { ProdFault } from "#e2e/prod-watch/prod-fault.type";
import type { WatchFaultsOptions } from "#e2e/prod-watch/watch-faults-options.type";

/** The fault kinds a findings line may carry; anything else is not a fault. */
const KINDS = new Set<string>([
  "pageerror",
  "console",
  "response",
  "image",
  "overflow",
  "empty-heading",
]);

/** The faults on the findings lines stamped at or after `since`. */
function faultsSince(file: string, since: Date): ProdFault[] {
  if (!existsSync(file)) return [];
  const faults: ProdFault[] = [];
  for (const line of readFileSync(file, "utf8").split("\n")) {
    if (line.trim() === "") continue;
    let entry: Record<string, unknown>;
    try {
      entry = JSON.parse(line) as Record<string, unknown>;
    } catch {
      continue;
    }
    const at = typeof entry["at"] === "string" ? Date.parse(entry["at"]) : Number.NaN;
    if (Number.isNaN(at) || at < since.getTime()) continue;
    const { kind, path, detail, spec, project } = entry;
    if (
      typeof kind !== "string" ||
      !KINDS.has(kind) ||
      typeof path !== "string" ||
      typeof detail !== "string"
    )
      continue;
    faults.push({
      kind: kind as ProdFault["kind"],
      path,
      detail,
      ...(typeof spec === "string" ? { spec } : {}),
      ...(typeof project === "string" ? { project } : {}),
    });
  }
  return faults;
}

/**
 * Files the faults one run recorded.
 *
 * @param options - the findings file, when the run started, the tracker and the quieted faults.
 * @returns the issue ids created and the ones commented on; both empty for a clean run.
 * @example
 * // playwright.prod.config.ts's globalTeardown
 * await fileFindings({
 *   file: ".stackra/prod-watch/findings.jsonl",
 *   since: new Date(process.env.PROD_WATCH_STARTED ?? 0),
 *   tracker: linearFaultTracker({ apiKey: process.env.LINEAR_API_KEY ?? "", teamId: process.env.LINEAR_TEAM_ID ?? "" }),
 * });
 */
export async function fileFindings(options: {
  readonly file: string;
  readonly since: Date;
  readonly tracker: FaultTracker;
  readonly quiet?: WatchFaultsOptions["quiet"];
}): Promise<{ readonly created: string[]; readonly commented: string[] }> {
  return fileFaults(
    dedupeFaults(faultsSince(options.file, options.since), options.quiet),
    options.tracker,
  );
}

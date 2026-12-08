/**
 * Stackra file contract:
 * Purpose: `appendFaults(file, faults)`, the production watch's findings file (STA-3695): one JSON line per fault, with
 *          its signature and the time it was seen, appended so the timer's runs build one history the ops stack can
 *          read next to the uptime checks.
 * Boundary: appends to `file`, creating it and its folder when missing; writes nothing else.
 * Runtime: node
 * Governing contract: STA-3695.
 */
import { appendFileSync, mkdirSync } from "node:fs";
import { dirname } from "node:path";

import { faultSignature } from "#e2e/prod-watch/fault-signature.function";
import type { ProdFault } from "#e2e/prod-watch/prod-fault.type";

/**
 * Appends `faults` to the JSONL file at `file`.
 *
 * @param file - the findings file (`.stackra/prod-watch/findings.jsonl`).
 * @param faults - the faults to record.
 * @param at - the time to stamp; now by default.
 * @example
 * appendFaults(".stackra/prod-watch/findings.jsonl", await watch.faults());
 */
export function appendFaults(
  file: string,
  faults: readonly ProdFault[],
  at: Date = new Date(),
): void {
  if (faults.length === 0) return;
  mkdirSync(dirname(file), { recursive: true });
  appendFileSync(
    file,
    faults
      .map((fault) =>
        JSON.stringify({ at: at.toISOString(), signature: faultSignature(fault), ...fault }),
      )
      .join("\n") + "\n",
  );
}

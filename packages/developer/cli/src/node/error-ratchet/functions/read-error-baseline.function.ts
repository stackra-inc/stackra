/**
 * Stackra file contract:
 * Purpose: `readErrorBaseline(root)`, the committed error-ratchet baseline of the workspace at `root`
 *          (`ERROR_RATCHET_BASELINE_FILE`), or `undefined` when the file does not exist yet.
 * Boundary: reads one YAML file; a rule or member missing from it means a baseline of zero.
 * Runtime: node
 * Governing contract: ADR 0232 (enforcement amendment of 2026-12-09); STA-3950.
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { parse } from "yaml";

import { ERROR_RATCHET_BASELINE_FILE } from "#node/error-ratchet/constants/error-ratchet-baseline-file.constant";
import type { ErrorRatchetCounts } from "#node/error-ratchet/types/error-ratchet-counts.type";

/**
 * The committed baseline, or `undefined` when there is none.
 *
 * @param root - the workspace root.
 * @returns rule name to member directory to the allowed count.
 * @example
 * readErrorBaseline(root)?.["no-raw-throw"]?.["packages/runtime/queue"]; // 35
 */
export function readErrorBaseline(root: string): ErrorRatchetCounts | undefined {
  const path = join(root, ERROR_RATCHET_BASELINE_FILE);
  if (!existsSync(path)) return undefined;
  return (parse(readFileSync(path, "utf8")) ?? {}) as ErrorRatchetCounts;
}

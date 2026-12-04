/**
 * Stackra file contract:
 * Purpose: `runwayEngineBlockFindings(root)`, the finding of a root runway that still carries the `providers.encore`
 *          block 0.34.0 removed: none, or one, located at `runway.yaml` and worded as gen's own refusal
 *          (`RUNWAY_ENGINE_BLOCK_REMOVED`: its code, its message and its fix), so `stackra validate` (the config phase
 *          and `--repository`) prints the one error the person also meets in gen and `stackra dev`.
 * Boundary: reads the root runway.yaml; writes nothing. An absent or unparsable runway gives no finding here: the
 *           config phase already reports a runway that does not parse.
 * Runtime: node
 * Governing contract: plan item V13 with the owner's ruling of 2026-12-04 ("hard remove now"); ADR 0296 (the root
 *                     runway); ADR 0282 (decision 3: checks in the CLI's packages).
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { RUNWAY_ENGINE_BLOCK_REMOVED } from "@stackra/gen";
import type { RawFinding } from "@stackra/repo-checks/node";
import { parse } from "yaml";

import { hasRunwayEngineBlock } from "#node/functions/has-runway-engine-block.function";

/** The root runway, relative to the repository root. */
const RUNWAY = "runway.yaml";

/**
 * The removed-block finding of the repository at `root`.
 *
 * @param root - the repository root.
 * @example
 * runwayEngineBlockFindings(root); // [{ rule: "runway-engine-block", dir: "", text: "runway.yaml: runway_engine_block_removed: …" }]
 */
export function runwayEngineBlockFindings(root: string): RawFinding[] {
  const path = join(root, RUNWAY);
  if (!existsSync(path)) return [];
  let runway: unknown;
  try {
    runway = parse(readFileSync(path, "utf8")) as unknown;
  } catch {
    return [];
  }
  if (!hasRunwayEngineBlock(runway)) return [];
  const { code, message, fix } = RUNWAY_ENGINE_BLOCK_REMOVED;
  // `path: text` is the located form `toFinding` reads; the code leads the text so the error is the same everywhere.
  return [{ rule: "runway-engine-block", dir: "", text: `${RUNWAY}: ${code}: ${message}; ${fix}` }];
}

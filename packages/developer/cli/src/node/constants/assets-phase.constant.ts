/**
 * Stackra file contract:
 * Purpose: `ASSETS_PHASE`, the `assets` phase of `stackra check` and `stackra validate`: `stackra assets check` as a
 *          phase. `assets/brand/brand.yaml` and its sources must be valid, every slot deterministic, and the output
 *          folder, the committed repository images and the README slot block current. Placeholders are not findings
 *          here (they only warn until a production release, decision D6). A repository without `brand.yaml` (core,
 *          an app made before 0.34.0) skips the phase.
 * Boundary: read-only (`runAssetKit` in check mode).
 * Runtime: node
 * Governing contract: ADR 0441 (as amended: the app asset kit, decision D7).
 */
import { existsSync } from "node:fs";
import { join } from "node:path";

import { ASSET_DEFAULTS, runAssetKit } from "@stackra/brand-kit";

import type { CheckPhase } from "#node/types/check-phase.type";

/** The `assets` phase. */
export const ASSETS_PHASE: CheckPhase = {
  name: "assets",
  tool: "brand-kit",
  adr: "0441",
  async run({ root }) {
    if (!existsSync(join(root, ASSET_DEFAULTS.brandFile)))
      return { findings: [], skipped: `no ${ASSET_DEFAULTS.brandFile}` };
    const result = await runAssetKit({ root, check: true });
    return {
      findings: result.issues.map((issue) => ({
        phase: "assets",
        tool: "brand-kit",
        rule: issue.code,
        path: issue.path,
        line: null,
        column: null,
        message: issue.message,
        severity: "error" as const,
        fixable: false,
        adr: "0441",
      })),
    };
  },
};

/**
 * Stackra file contract:
 * Purpose: `releasePlaceholderFindings(root, families)`, the production release gate of the app asset kit (decision
 *          D6): for a release that ships the given slot families (a store submission ships `mobile`, a web production
 *          release `web`), every required slot of those families that Stackra makes and that is still made from a
 *          Stackra placeholder, or whose source is missing, plus every problem with `brand.yaml` or its sources. It
 *          decides from the source files in `assets/brand/` as they are now (hashed against `PLACEHOLDER_HASHES`),
 *          never from the git-ignored asset manifest, and from the families the release ships whatever `targets`
 *          says, so a stale manifest or a short `targets` list cannot let a placeholder through.
 * Boundary: reads only (`assetReport`); returns findings and never throws for a bad file. A repository without
 *           `brand.yaml` (an app made before 0.34.0) has no finding. Recommended and optional slots are left to the
 *           doctor's warnings.
 * Runtime: node
 * Governing contract: ADR 0441 (as amended: the app asset kit, decision D6); ADR 0024 (decision 2).
 */
import { existsSync } from "node:fs";
import { join } from "node:path";

import type { AssetFamily } from "#contracts/enums/asset-family.enum";
import { SlotMake } from "#contracts/enums/slot-make.enum";
import { SlotNeed } from "#contracts/enums/slot-need.enum";
import { SlotState } from "#contracts/enums/slot-state.enum";
import type { BrandCheckIssue } from "#contracts/types/brand-check-issue.type";
import { ASSET_DEFAULTS } from "#core/constants/asset-defaults.constant";
import { assetReport } from "#core/functions/asset-report.function";

/**
 * What refuses a release of `families` from the repository at `root`.
 *
 * @example
 * const findings = await releasePlaceholderFindings(".", ["mobile"]);
 * if (findings.length > 0) throw new Error(findings.map((finding) => finding.message).join("; "));
 */
export async function releasePlaceholderFindings(
  root: string,
  families: readonly AssetFamily[],
): Promise<BrandCheckIssue[]> {
  if (!existsSync(join(root, ASSET_DEFAULTS.brandFile))) return [];
  const report = await assetReport(root, { all: true });
  const findings: BrandCheckIssue[] = report.problems.map((message) => ({
    code: "invalid_source",
    path: ASSET_DEFAULTS.brandFile,
    message,
  }));
  for (const row of report.rows) {
    if (!families.includes(row.family) || row.need !== SlotNeed.Required) continue;
    if (row.make !== SlotMake.Derived && row.make !== SlotMake.Copied) continue;
    if (row.state === SlotState.Placeholder)
      findings.push({
        code: "placeholder_slot",
        path: row.source,
        message: `${row.label} is still the Stackra placeholder (${row.source}); replace the source in ${ASSET_DEFAULTS.brandDir}/ before a production release`,
      });
    else if (row.state === SlotState.Missing)
      findings.push({
        code: "missing_slot",
        path: row.source,
        message: `${row.label} has no source (${row.source}); a production release needs it`,
      });
  }
  return findings;
}

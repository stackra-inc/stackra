/**
 * Stackra file contract:
 * Purpose: `brandReleaseIssues(repository, families)`, the app asset kit's production gate in Runway's terms: the
 *          findings of `releasePlaceholderFindings` (@stackra/brand-kit) as `RunwayIssue`s, for a release that ships
 *          the given slot families (`mobile` for a production mobile build and every store submission, `web` for a
 *          web production build or publish). It decides from the source files in `assets/brand/` as they are now,
 *          never from the git-ignored asset manifest, and from the families the release ships, whatever
 *          `brand.yaml` `targets` says.
 * Boundary: reads only; no `brand.yaml` (an app made before 0.34.0) means no issue. The caller decides when it runs.
 * Runtime: node
 * Governing contract: ADR 0441 (as amended: the app asset kit, decision D6); ADR 0024 (decision 2).
 */
import { releasePlaceholderFindings } from "@stackra/brand-kit";
import type { AssetFamily } from "@stackra/brand-kit/contracts";

import type { RunwayIssue } from "#core/types/runway-issue.type";

/**
 * The issues that refuse a release of `families`.
 *
 * @example
 * issues.push(...(await brandReleaseIssues(repository, ["mobile"])));
 */
export async function brandReleaseIssues(
  repository: string,
  families: readonly AssetFamily[],
): Promise<RunwayIssue[]> {
  return (await releasePlaceholderFindings(repository, families)).map((finding) => ({
    path: finding.path,
    message: finding.message,
  }));
}

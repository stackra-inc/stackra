/**
 * Stackra file contract:
 * Purpose: `brandReleaseIssues(repository, families, options?)`, the app asset kit's production gate in Runway's terms:
 *          the findings of `releasePlaceholderFindings` (@stackra/brand-kit) as `RunwayIssue`s, for a release that
 *          ships the given slot families (`mobile` for a production mobile build and every store submission, `web` for
 *          a web production build or publish). It decides from the source files in `assets/brand/` as they are now,
 *          never from the git-ignored asset manifest, and from the families the release ships, whatever
 *          `brand.yaml` `targets` says. Runway calls it only when the root runway ships that family, so a missing
 *          `brand.yaml` is refused (deleting it cannot turn the gate off). With `expoDirs`, the images each Expo
 *          config there names are hashed too and a Stackra placeholder among them is refused: until the Expo config
 *          reads `.stackra/brand/app`, the build ships those files, not the kit's.
 * Boundary: reads only; the caller decides when it runs.
 * Runtime: node
 * Governing contract: ADR 0441 (as amended: the app asset kit, decision D6); ADR 0024 (decision 2).
 */
import { expoIconPlaceholderFindings, releasePlaceholderFindings } from "@stackra/brand-kit";
import type { AssetFamily } from "@stackra/brand-kit/contracts";

import type { RunwayIssue } from "#core/types/runway-issue.type";

/**
 * The issues that refuse a release of `families`.
 *
 * @example
 * issues.push(...(await brandReleaseIssues(repository, ["mobile"], { expoDirs: [templateDir] })));
 */
export async function brandReleaseIssues(
  repository: string,
  families: readonly AssetFamily[],
  options: { readonly expoDirs?: readonly string[] } = {},
): Promise<RunwayIssue[]> {
  const findings = [
    ...(await releasePlaceholderFindings(repository, families, { requireDeclaration: true })),
    ...(options.expoDirs ?? []).flatMap((dir) => expoIconPlaceholderFindings(dir)),
  ];
  return findings.map((finding) => ({ path: finding.path, message: finding.message }));
}

/**
 * Stackra file contract:
 * Purpose: `assertNoPlaceholdersForRelease(root, release)`, the throwing form of `releasePlaceholderFindings` for the
 *          places a production release is decided: it resolves when the families the release ships have every
 *          required slot made from the app's own sources, and throws `PlaceholderReleaseError` otherwise.
 * Boundary: reads only; decides from the source files, never from the git-ignored asset manifest.
 * Runtime: node
 * Governing contract: ADR 0441 (as amended: the app asset kit, decision D6).
 */
import type { AssetFamily } from "#contracts/enums/asset-family.enum";
import { PlaceholderReleaseError } from "#core/errors/placeholder-release.error";
import { releasePlaceholderFindings } from "#core/functions/release-placeholder-findings.function";

/**
 * Throws when the release would ship a Stackra placeholder.
 *
 * @example
 * await assertNoPlaceholdersForRelease(".", { what: "A store submission", families: ["mobile"] });
 * @throws PlaceholderReleaseError naming every placeholder or missing required slot, and every source problem.
 */
export async function assertNoPlaceholdersForRelease(
  root: string,
  release: {
    readonly what: string;
    readonly families: readonly AssetFamily[];
    /** Refuse a missing `brand.yaml` (the caller knows the release ships these families). */
    readonly requireDeclaration?: boolean;
  },
): Promise<void> {
  const findings = await releasePlaceholderFindings(root, release.families, {
    requireDeclaration: release.requireDeclaration === true,
  });
  if (findings.length > 0) throw new PlaceholderReleaseError(release.what, findings);
}

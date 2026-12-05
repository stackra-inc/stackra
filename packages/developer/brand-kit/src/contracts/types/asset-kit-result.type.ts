/**
 * Stackra file contract:
 * Purpose: `AssetKitResult`, what one app asset kit run did or found: ok, the issues (invalid declaration, missing
 *          source, not deterministic, stale output, stale committed image, stale README block), the files it wrote
 *          (write mode), the manifest a fresh build gives and the slot report.
 * Boundary: a type in the leaf entry.
 * Runtime: isomorphic
 * Governing contract: ADR 0441 (as amended: the app asset kit, decisions D3 and D7).
 */
import type { AssetManifest } from "#contracts/types/asset-manifest.type";
import type { AssetReport } from "#contracts/types/asset-report.type";
import type { BrandCheckIssue } from "#contracts/types/brand-check-issue.type";

/**
 * The outcome of one run.
 *
 * @example
 * if (!result.ok) for (const issue of result.issues) console.error(issue.message);
 */
export interface AssetKitResult {
  /** True when nothing is wrong (check mode) or everything was written (write mode). */
  readonly ok: boolean;

  /** Every problem found, sorted by path. */
  readonly issues: readonly BrandCheckIssue[];

  /** Repository-relative paths written (write mode), or that a write would change (check mode). */
  readonly changed: readonly string[];

  /** The manifest of a fresh build; absent when the declaration is invalid. */
  readonly manifest?: AssetManifest;

  /** The slot report. */
  readonly report: AssetReport;
}

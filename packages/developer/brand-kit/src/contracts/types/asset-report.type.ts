/**
 * Stackra file contract:
 * Purpose: `AssetReport`, what `assetReport` found in one repository: the read `brand.yaml` (when it is valid), the
 *          problems with it, each source role's status, and one row per slot of the declared families (or of every
 *          family). `stackra assets list`, the doctor's Brand group and the release gate read it.
 * Boundary: a type in the leaf entry.
 * Runtime: isomorphic
 * Governing contract: ADR 0441 (as amended: the app asset kit, decisions D6 and D7).
 */
import type { AssetSlotRow } from "#contracts/types/asset-slot-row.type";
import type { BrandDeclaration } from "#contracts/types/brand-declaration.type";
import type { SourceStatus } from "#contracts/types/source-status.type";

/**
 * The asset slots of one repository.
 *
 * @example
 * const left = report.rows.filter((row) => row.state === "placeholder").length;
 */
export interface AssetReport {
  /** The repository-relative path of the declaration (`assets/brand/brand.yaml`). */
  readonly file: string;

  /** The read declaration; absent when the file is missing or invalid. */
  readonly declaration?: BrandDeclaration;

  /** One line per problem with the declaration or a source (empty when all is well). */
  readonly problems: readonly string[];

  /** Each source role, resolved. */
  readonly sources: readonly SourceStatus[];

  /** One row per slot, in catalogue order. */
  readonly rows: readonly AssetSlotRow[];
}

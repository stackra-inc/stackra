/**
 * Stackra file contract:
 * Purpose: Stand-in barrel: the `./contracts` entry of @stackra/brand-kit (the kit file, the generator options, the
 *          output kinds, the asset manifest and the check result; and the app asset kit's declaration, slot
 *          catalogue types and report), until `stackra gen` writes the entry barrels (STA-339).
 * Boundary: names each re-export and declares nothing; every file here is a leaf.
 * Runtime: isomorphic
 * Governing contract: ADR 0117 (decision 2); ADR 0294 (decision 15); ADR 0441 (as amended).
 */
export { AssetFamily } from "#contracts/enums/asset-family.enum";
export { BrandOutput } from "#contracts/enums/brand-output.enum";
export { Endorsement } from "#contracts/enums/endorsement.enum";
export { KitStatus } from "#contracts/enums/kit-status.enum";
export { SlotChannel } from "#contracts/enums/slot-channel.enum";
export { SlotMake } from "#contracts/enums/slot-make.enum";
export { SlotNeed } from "#contracts/enums/slot-need.enum";
export { SlotState } from "#contracts/enums/slot-state.enum";
export type { AssetKitResult } from "#contracts/types/asset-kit-result.type";
export type { AssetKitRunOptions } from "#contracts/types/asset-kit-run-options.type";
export type { AssetManifest } from "#contracts/types/asset-manifest.type";
export type { AssetManifestEntry } from "#contracts/types/asset-manifest-entry.type";
export type { AssetReport } from "#contracts/types/asset-report.type";
export type { AssetSlot } from "#contracts/types/asset-slot.type";
export type { AssetSlotRow } from "#contracts/types/asset-slot-row.type";
export type { BrandCheckIssue } from "#contracts/types/brand-check-issue.type";
export type { BrandCheckResult } from "#contracts/types/brand-check-result.type";
export type { BrandDeclaration } from "#contracts/types/brand-declaration.type";
export type { BrandKit } from "#contracts/types/brand-kit.type";
export type { BrandKitOptions } from "#contracts/types/brand-kit-options.type";
export type { BrandKitParent } from "#contracts/types/brand-kit-parent.type";
export type { BrandKitRunOptions } from "#contracts/types/brand-kit-run-options.type";
export type { GeneratedFile } from "#contracts/types/generated-file.type";
export type { KitInput } from "#contracts/types/kit-input.type";
export type { SlotFile } from "#contracts/types/slot-file.type";
export type { SourceRole } from "#contracts/types/source-role.type";
export type { SourceStatus } from "#contracts/types/source-status.type";
export type { StoreCaption } from "#contracts/types/store-caption.type";
export type { StoreCaptionSet } from "#contracts/types/store-caption-set.type";
export type { SvgRenderer } from "#contracts/types/svg-renderer.type";

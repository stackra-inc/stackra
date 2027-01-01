/**
 * Stackra file contract:
 * Purpose: `NEON_REGION_FOR_KEY`, the default Neon region id for each Stackra `RegionKey` preset that has a direct
 *          Neon region equivalent (`eu` -> `aws-eu-central-1`).
 * Boundary: data only, frozen.
 * Runtime: isomorphic
 * Governing contract: ADR 0354 (regions); ADR 0238 (decision 1: Neon); ADR 0544.
 */
import { RegionKey } from "#core/enums/region-key.enum";

/** Default Neon region id for each RegionKey that has a direct Neon region equivalent. */
export const NEON_REGION_FOR_KEY: Readonly<Partial<Record<RegionKey, string>>> = Object.freeze({
  [RegionKey.Eu]: "aws-eu-central-1",
});

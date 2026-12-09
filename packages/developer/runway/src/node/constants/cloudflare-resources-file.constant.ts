/**
 * Stackra file contract:
 * Purpose: `CLOUDFLARE_RESOURCES_FILE`, where `runway resources apply` records the bucket names and KV namespace ids it
 *          ensured for one environment, relative to the repository root: `.stackra/runway/cloudflare-resources.<env>.json`.
 *          `cloudflareResourceEnvOf` reads it back as deploy job variables, so `stackra runway up` (G7) hands the
 *          Workers deploy the ids it binds.
 * Boundary: data only. The file sits under the gitignored `.stackra/` (ADR 0091 as amended by ADR 0542), so an id never
 *           reaches git; it holds names and ids, never a secret.
 * Runtime: node
 * Governing contract: ADR 0542 (decision 3); ADR 0091; STA-3856.
 */

/** The record file of one environment's ensured resources, relative to the repository root. */
export const CLOUDFLARE_RESOURCES_FILE = Object.freeze({
  /** The folder, under the gitignored `.stackra/`. */
  folder: ".stackra/runway",
  /** The file name of `environment`'s record. */
  name: (environment: string): string => `cloudflare-resources.${environment}.json`,
  /** The record's format version; a reader refuses another. */
  version: 1,
} as const);

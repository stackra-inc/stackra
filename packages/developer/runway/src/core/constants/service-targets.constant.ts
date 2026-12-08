/**
 * Stackra file contract:
 * Purpose: `SERVICE_TARGETS`, the destinations that run a repository's services (`encore-cloud`, `aws-ecs`, `compose`,
 *          `helm`, `cloudflare-workers` for its generated service members, ADR 0542, and `cloudflare-wfp`, an app's
 *          services bundled into one Workers for Platforms user Worker, ADR 0542 amendment of 2026-12-08), so a deploy to one ships the
 *          services' Postgres migrations; `deployEvidence` and `runway evidence` judge `destructive` for them from gen's
 *          migration classes, and `runway migrations:record` records what such a deploy applied.
 * Boundary: a frozen set of target names. `cloudflare-workers` also ships hand-written Workers that run no Postgres
 *           migration: `deployEvidence` tells the two apart by the member's `service` block.
 * Runtime: isomorphic
 * Governing contract: ADR 0533 (decision 3); ADR 0159 (decision 3); STA-2866; ADR 0542 (decision 2: migrations before
 *                     the upload).
 */

/** The targets that run services. */
export const SERVICE_TARGETS: ReadonlySet<string> = new Set([
  "encore-cloud",
  "aws-ecs",
  "compose",
  "helm",
  "cloudflare-workers",
  "cloudflare-wfp",
]);

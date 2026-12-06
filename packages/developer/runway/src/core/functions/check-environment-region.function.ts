/**
 * Stackra file contract:
 * Purpose: `checkEnvironmentRegion(root)`, the region check of a product's parsed root runway: its staging and
 *          production each name `region` (`me`, `eu` or `ksa`), since figentra/infra places the environment in that
 *          region of the product's one account (`ref:aws.account`) (ADR 0524);
 *          any environment in `ksa`, which runs in Google Cloud, needs the product's GCP project
 *          (`providers.gcp.project: true`); and an environment in `me` names no t4g or m6g cache node class, which the
 *          UAE region (me-central-1) does not offer.
 * Boundary: pure; returns every failure instead of throwing, for `runway validate` to print. A runway without
 *           `product` (Stackra core) is not a product estate and is skipped; an environment it does not declare is too.
 *           A self-hosted environment (every destination it names is self-hosted, `SELF_HOSTED_DESTINATIONS`: the
 *           `compose` the default hosting preset gives it) is placed by whoever runs the host, not by figentra/infra,
 *           so it needs no region and no vendor account to validate (plan A42, owner ruling 2).
 * Runtime: isomorphic
 * Governing contract: ADR 0524; OS ADR 0001 (tenant regions); STA-2104; plan A42; STA-3273.
 */
import { SELF_HOSTED_DESTINATIONS } from "#core/constants/self-hosted-destinations.constant";
import { RegionKey } from "#core/enums/region-key.enum";
import { RunwayEnvironment } from "#core/enums/runway-environment.enum";
import type { RootRunway } from "#core/types/root-runway.type";
import type { RunwayIssue } from "#core/types/runway-issue.type";

/** The cache node families the UAE region does not offer (the cost plan of 2026-11-06). */
const UNOFFERED_IN_ME = /^cache\.(?:t4g|m6g)\./;

/** The environments a product must place in a region. */
const PLACED = [RunwayEnvironment.Staging, RunwayEnvironment.Production] as const;

/** Whether an environment ships only to self-hosted destinations (at least one, each such as `compose`). */
function selfHosted(destinations: Readonly<Record<string, string>> | undefined): boolean {
  const names = Object.values(destinations ?? {});
  return names.length > 0 && names.every((name) => SELF_HOSTED_DESTINATIONS.includes(name));
}

/**
 * Every declared staging or production environment of a product runway that names no region.
 *
 * @example
 * checkEnvironmentRegion(root);
 * // [{ path: "environments.staging.region", message: "Name the tenant region …" }]
 */
export function checkEnvironmentRegion(root: RootRunway): RunwayIssue[] {
  if (root.product === undefined) return [];
  const unplaced = PLACED.filter(
    (environment) =>
      root.environments[environment] !== undefined &&
      root.environments[environment]?.region === undefined &&
      !selfHosted(root.environments[environment]?.destinations),
  ).map((environment) => ({
    path: `environments.${environment}.region`,
    message:
      "Name the tenant region this environment lives in (me, eu or ksa); figentra/infra places it there",
  }));
  const withoutProject =
    root.providers?.gcp?.project === true
      ? []
      : Object.entries(root.environments)
          .filter(([, environment]) => environment?.region === RegionKey.Ksa)
          .map(([name]) => ({
            path: `environments.${name}.region`,
            message:
              "ksa runs in Google Cloud: set `providers.gcp.project: true` so figentra/infra vends the product's project",
          }));
  const unofferedCache = Object.entries(root.environments)
    .filter(
      ([, environment]) =>
        environment?.region === RegionKey.Me &&
        UNOFFERED_IN_ME.test(environment.shared?.cache?.class ?? ""),
    )
    .map(([name]) => ({
      path: `environments.${name}.shared.cache.class`,
      message:
        "me-central-1 offers no ElastiCache t4g or m6g nodes: use serverless, an m7g or a t3 class",
    }));
  return [...unplaced, ...withoutProject, ...unofferedCache];
}

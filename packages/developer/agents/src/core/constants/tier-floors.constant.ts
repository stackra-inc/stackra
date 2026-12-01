/**
 * Stackra file contract:
 * Purpose: `TIER_FLOORS`, the changed paths that raise a diff's lowest allowed tier, highest first: a new package or
 *          service is big; a new app or Worker, a migration, a public contract, a permission and money code are feature.
 * Boundary: a frozen value; paths matched by `TIER_NEUTRAL_PATH` never raise the floor.
 * Runtime: isomorphic
 * Governing contract: ADR 0502 (tier floors); STA-2941 (ported from Figentra Flow 0.11.0).
 */
import type { TierFloor } from "#core/types/tier-floor.type";

/** Each floor: its tier, why, and whether a `git diff --name-status` row hits it. */
export const TIER_FLOORS: readonly TierFloor[] = Object.freeze([
  {
    tier: "big",
    why: "a new service or package",
    match: (status: string, path: string): boolean =>
      status.startsWith("A") &&
      /^(?:services\/[^/]+|packages\/(?!tooling\/)[^/]+\/[^/]+)\/package\.json$/.test(path),
  },
  {
    tier: "feature",
    why: "a new app or Worker member",
    match: (status: string, path: string): boolean =>
      status.startsWith("A") && /^(?:apps|workers)\/[^/]+\/package\.json$/.test(path),
  },
  {
    tier: "feature",
    why: "a migration",
    match: (_status: string, path: string): boolean =>
      /\/database\/migrations\/|\.migration\.ts$/.test(path),
  },
  {
    tier: "feature",
    why: "a public contract",
    match: (_status: string, path: string): boolean =>
      /\/src\/contracts\/|(?:^|\/)(?:stackra\.manifest|openapi)\.json$/.test(path),
  },
  {
    tier: "feature",
    why: "a permission",
    match: (_status: string, path: string): boolean => /\.permissions\.ts$|\/access\//.test(path),
  },
  {
    tier: "feature",
    why: "payment or money code",
    match: (_status: string, path: string): boolean =>
      path.startsWith("packages/commerce/") ||
      /(?:^|[/.-])(?:payments?|money|ledgers?|billing|payouts?|refunds?)(?:[/.-]|$)/i.test(path),
  },
]);

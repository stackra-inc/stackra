/**
 * Stackra file contract:
 * Purpose: `runnersOf(providers)`, the runners a root runway accepts besides a GitHub Actions job, parsed from its open
 *          `providers.runners` block with `RUNWAY_RUNNERS_SCHEMA` (ADR 0523 amendment of 2026-12-09, STA-3856).
 * Boundary: pure. No block is no runner (an empty list), so a product that names none keeps the GitHub-only proof.
 *           A block that does not parse throws with every issue at its `providers.runners.…` path, never a value.
 * Runtime: isomorphic
 * Governing contract: ADR 0523 (amendment of 2026-12-09); STA-3856.
 */
import { RUNWAY_RUNNERS_SCHEMA } from "#core/constants/runway-runners-schema.constant";
import { RunwayInvalidError } from "#core/errors/runway-invalid.error";
import type { RunwayRunner } from "#core/types/runway-runner.type";

/**
 * The runners `providers` declares, in key order.
 *
 * @param providers - the root runway's `providers` block (or undefined for a root without one).
 * @throws RunwayInvalidError naming each invalid path under `providers.runners`.
 * @example
 * runnersOf(root.providers); // [{ key: "build-box", vault: "https://vault.figentra.com", environments: ["staging"], … }]
 */
export function runnersOf(
  providers: Readonly<Record<string, unknown>> | undefined,
): readonly RunwayRunner[] {
  const block = providers?.["runners"];
  if (block === undefined) return [];
  const parsed = RUNWAY_RUNNERS_SCHEMA.safeParse(block);
  if (!parsed.success)
    throw new RunwayInvalidError(
      "runway.yaml",
      parsed.error.issues.map((issue) => ({
        path: ["providers", "runners", ...issue.path.map(String)].join("."),
        message: issue.message,
      })),
    );
  return Object.entries(parsed.data)
    .map(([key, runner]) => ({ key, ...runner }))
    .toSorted((a, b) => a.key.localeCompare(b.key));
}

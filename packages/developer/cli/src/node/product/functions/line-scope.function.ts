/**
 * Stackra file contract:
 * Purpose: `lineScope(flag, packages, owners)`, the npm scope a product's shell and template lines are published under:
 *          the `--scope` flag, else `STACKRA_LINE_SCOPE`, else the scope of the product's own packages that the root
 *          runway names (a Figentra product's packages and its lines share `@figentra`), else `@stackra` when every
 *          line the root runway names is Stackra's (a created app has no product packages, ADR 0515).
 * Boundary: pure apart from the environment read; refuses when nothing names a scope. A `stackra/*` line itself is
 *           always `@stackra` whatever this answers (`scopeOfLine`).
 * Runtime: node
 * Governing contract: ADR 0481 (decision 4: Runway names no owner's scope; the caller passes it; amendment of
 *                     2026-12-04: one scope per owner, `stackra/*` is `@stackra`).
 */
import { STACKRA_LINE_OWNER } from "#node/product/constants/stackra-line-owner.constant";
import { CliUsageError } from "#node/errors/cli-usage.error";

/**
 * The lines' scope.
 *
 * @param owners - the owners of the lines the root runway names (`stackra` for `stackra/console@0`).
 * @throws CliUsageError when neither the flag, the environment, a scoped product package nor an all-Stackra set of
 *         lines names one.
 * @example
 * lineScope(undefined, ["@figentra/acme-example"]); // "@figentra"
 * lineScope(undefined, [], ["stackra"]); // "@stackra"
 */
export function lineScope(
  flag: string | undefined,
  packages: readonly string[],
  owners: readonly string[] = [],
): string {
  const allStackra =
    owners.length > 0 && owners.every((owner) => owner === STACKRA_LINE_OWNER.owner);
  const scope =
    flag ??
    process.env["STACKRA_LINE_SCOPE"] ??
    packages.find((name) => name.startsWith("@"))?.split("/")[0] ??
    (allStackra ? STACKRA_LINE_OWNER.scope : undefined);
  if (scope === undefined || scope === "")
    throw new CliUsageError("name the lines' npm scope: --scope <@scope> or STACKRA_LINE_SCOPE");
  return scope;
}

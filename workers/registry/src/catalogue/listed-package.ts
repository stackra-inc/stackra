/**
 * Stackra file contract:
 * Purpose: `listedPackage`: the one listing rule the catalogue and the browser's covers share: a package is listed
 *          when it exists, its scope exists, its scope's read rule is one the caller accepts, and no `name_rules` row
 *          hides its name. The catalogue accepts `open` and `licensed`; covers accept `open` only, so a Pro file is
 *          never served without a licence (STA-3826).
 * Boundary: reads only; returns null for anything not listed, so every caller answers npm's 404 the same way.
 * Runtime: worker
 * Governing contract: ADR 0453 (decisions 3, 11 and 13); ADR 0461 (decision 3).
 */
import type { ListedPackage } from "#src/interfaces/listed-package.interface";
import type { RegistryDeps } from "#src/interfaces/registry-deps.interface";
import type { ScopeRow } from "#src/interfaces/scope-row.interface";

/**
 * The package and its scope when the package is listed under one of the accepted read rules, or null.
 *
 * @example
 * await listedPackage(deps, "@stackra/core", ["open"]); // { pkg, scope }, or null for a licensed or hidden package
 */
export async function listedPackage<R extends ScopeRow["read_rule"]>(
  deps: RegistryDeps,
  name: string,
  accepted: readonly R[],
): Promise<ListedPackage<R> | null> {
  const pkg = await deps.store.package(name);
  const scope = pkg === null ? null : await deps.store.scope(pkg.scope);
  if (pkg === null || scope === null || !isAccepted(scope, accepted)) return null;
  if ((await deps.store.nameRule(name)) !== null) return null;
  return { pkg, scope };
}

/** Whether a scope's read rule is one of the accepted ones; narrows the row's `read_rule` to them. */
function isAccepted<R extends ScopeRow["read_rule"]>(
  scope: ScopeRow,
  accepted: readonly R[],
): scope is ScopeRow & { readonly read_rule: R } {
  return (accepted as readonly ScopeRow["read_rule"][]).includes(scope.read_rule);
}

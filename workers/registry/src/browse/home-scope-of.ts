/**
 * Stackra file contract:
 * Purpose: `homeScopeOf`: the namespace a served host's `/` opens (npm.stackra.figentra.com opens `@stackra`), or null
 *          for the all-namespaces home.
 * Boundary: pure. A host counts only when the Worker serves it (REGISTRY_HOST or REGISTRY_ALIAS_HOSTS) and a
 *           namespace's `display.hosts` names it, so neither a forged Host header nor a configuration typo can take
 *           over a host's home.
 * Runtime: worker
 * Governing contract: ADR 0453 (decision 1); STA-2892; STA-3774.
 */
import type { ScopeBrand } from "#src/interfaces/scope-brand.interface";

/**
 * The namespace whose page a served host's `/` shows, or null.
 *
 * @example
 * homeScopeOf(brands, deps.settings.hosts, "npm.stackra.figentra.com")?.scope; // "@stackra"
 * homeScopeOf(brands, deps.settings.hosts, "registry.figentra.com"); // null
 */
export function homeScopeOf(
  brands: readonly ScopeBrand[],
  served: readonly string[],
  hostname: string,
): ScopeBrand | null {
  const host = hostname.toLowerCase();
  if (!served.includes(host)) return null;
  return brands.find((brand) => brand.hosts.includes(host)) ?? null;
}

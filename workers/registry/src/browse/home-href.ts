/**
 * Stackra file contract:
 * Purpose: `homeHrefOf`: the link to the all-namespaces home (the Figentra Registry page) from a page served on a
 *          host. On a host whose `/` is a namespace's page (npm.stackra.figentra.com opens `@stackra`), the home is
 *          the main host's `/`; on every other host it is this host's `/`.
 * Boundary: pure. Only REGISTRY_HOST (`settings.hosts[0]`) is ever named, never a host taken from the request.
 * Runtime: worker
 * Governing contract: ADR 0453 (decision 1); ADR 0297 (decision 4); STA-2892; STA-3774.
 */
import { localePath } from "#src/browse/locale-path";
import { homeScopeOf } from "#src/browse/home-scope-of";
import type { BrowseLocale } from "#src/interfaces/browse-locale.type";
import type { RegistrySettings } from "#src/interfaces/registry-settings.interface";
import type { ScopeBrand } from "#src/interfaces/scope-brand.interface";

/**
 * The all-namespaces home's link in a locale.
 *
 * @example
 * homeHrefOf(settings, brands, "npm.stackra.figentra.com", "ar"); // "https://npm.figentra.com/ar/"
 * homeHrefOf(settings, brands, "registry.figentra.com", "en"); // "/"
 */
export function homeHrefOf(
  settings: Pick<RegistrySettings, "hosts">,
  brands: readonly ScopeBrand[],
  hostname: string,
  locale: BrowseLocale,
): string {
  const path = localePath(locale, "/");
  const main = settings.hosts[0];
  return main !== undefined && homeScopeOf(brands, settings.hosts, hostname) !== null
    ? `https://${main}${path}`
    : path;
}

/**
 * Stackra file contract:
 * Purpose: `listNamespaces`: `GET /` for a client that is not a browser (npm, pnpm, Yarn, curl, an agent): the
 *          registry's public namespaces as JSON, each with its access, licence rule (`open-source` or `commercial`),
 *          title, description, item counts per kind and links, so a request to the registry root never gets an HTML
 *          page it cannot read (STA-3774).
 * Boundary: metadata only, to anyone, for the `open` and `licensed` scopes (an `internal` scope is never listed), the
 *           same counts as the browser's home page; publicly cached with `Vary: accept`, because a browser gets the
 *           HTML home on the same URL.
 * Runtime: worker
 * Governing contract: ADR 0453 (decisions 4, 10 and 12); ADR 0527 (namespaces as data); STA-3774.
 */
import { scopeBrandsOf } from "#src/browse/scope-brands";
import { publicCache } from "#src/catalogue/public-cache";
import { BROWSE_MESSAGES } from "#src/constants/browse-messages.constant";
import { json } from "#src/http/json";
import type { RegistryDeps } from "#src/interfaces/registry-deps.interface";

/**
 * The public namespaces as JSON.
 *
 * @example
 * await (await listNamespaces(deps)).json();
 * // { name: "Figentra Registry", namespaces: [{ scope: "@stackra", access: "open", items: 12, kinds: { package: 12 }, … }] }
 */
export async function listNamespaces(deps: RegistryDeps): Promise<Response> {
  const brands = await scopeBrandsOf(deps);
  return json(
    {
      name: BROWSE_MESSAGES.en.title,
      namespaces: brands.map((brand) => ({
        scope: brand.scope,
        access: brand.access,
        licence: brand.licence,
        title: brand.title.en,
        description: brand.description?.en ?? null,
        items: brand.items,
        kinds: brand.counts,
        docs: brand.docsUrl,
        repository: brand.githubUrl,
      })),
    },
    200,
    { ...publicCache(deps), vary: "accept" },
  );
}

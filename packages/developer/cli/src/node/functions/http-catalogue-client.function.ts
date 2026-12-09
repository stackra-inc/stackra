/**
 * Stackra file contract:
 * Purpose: `httpCatalogueClient(access)`, the `CatalogueClient` over the registry's HTTP API: the item from
 *          `GET /-/stackra/v1/catalogue/@scope/name`, the version manifest from `GET /@scope/name/<version>` and its
 *          tarball from `dist.tarball`, checked against `dist.integrity`. A `dist.tarball` on another host (a registry
 *          alias, such as the old `npm.stackra.figentra.com` while the registry moves to `npm.figentra.com`) is read
 *          by its standard `<name>/-/<file>.tgz` path on the registry's own origin (STA-3765), so an alias can never
 *          stop `stackra create` or `stackra add`.
 * Boundary: reads only. Checks every answer before trusting it (the catalogue schema, an SHA-512 integrity it
 *           recomputes) and sends the licence token only to the registry's own origin; any other off-origin URL is
 *           still refused. An answer the schema refuses
 *           is one line naming the first field, never the raw issue list (STA-3462, R9).
 * Runtime: node
 * Governing contract: ADR 0453 (decisions 4, 8, 10 and 12); ADR 0260 (amendment 2026-12-09, STA-3923: timed).
 */
import { createHash } from "node:crypto";

import { CATALOGUE_ITEM_SCHEMA } from "@stackra/skills/contracts";

import { CLI_OUTBOUND_TIMEOUTS } from "#node/constants/cli-outbound-timeouts.constant";
import { cliFetch } from "#node/functions/cli-fetch.function";
import type { CatalogueClient } from "#node/types/catalogue-client.type";
import type { RegistryAccess } from "#node/types/registry-access.type";

/**
 * Where to read a version's tarball: `dist.tarball` itself on the registry's origin; on another origin, the same
 * path on the registry's origin when it is the npm tarball path of `name` (`/<name>/-/<file>.tgz`). A registry that
 * still names an alias host in its packuments then serves the bytes from the origin the user chose, the integrity
 * check still proves them, and the token still never leaves that origin. Any other URL is returned unchanged, so
 * `get` refuses it.
 *
 * @param tarball - the manifest's `dist.tarball`.
 * @param name - the package name, `@scope/name`.
 * @param base - the registry's origin.
 * @returns the URL to fetch.
 * @example
 * tarballUrl("https://old.test/@s/a/-/a-1.0.0.tgz", "@s/a", new URL("https://new.test/"));
 * // URL "https://new.test/@s/a/-/a-1.0.0.tgz"
 */
function tarballUrl(tarball: string, name: string, base: URL): URL {
  const url = new URL(tarball, base);
  if (url.origin === base.origin) return url;
  // Only the npm tarball path of this very package: `/<name>/-/<file>.tgz`, the file one path segment (the URL
  // parser has already folded any `..`), and no query string that could steer the registry.
  const prefix = `/${name}/-/`;
  const file = url.pathname.slice(prefix.length);
  if (
    url.search !== "" ||
    !url.pathname.startsWith(prefix) ||
    !file.endsWith(".tgz") ||
    file.includes("/")
  )
    return url;
  return new URL(url.pathname.slice(1), base);
}

/**
 * The registry client `stackra add` uses.
 *
 * @param access - the registry origin and licence token.
 * @param fetcher - the fetch to use; by default `outboundFetch` bounded by `CLI_OUTBOUND_TIMEOUTS.registry` (10 s).
 * @example
 * const client = httpCatalogueClient({ origin: "https://npm.figentra.com/", token: undefined });
 */
export function httpCatalogueClient(
  { origin, token }: RegistryAccess,
  fetcher: typeof fetch = cliFetch("cli.registry", CLI_OUTBOUND_TIMEOUTS.registry),
): CatalogueClient {
  const base = new URL(origin);
  const get = async (url: URL): Promise<Response> => {
    if (url.origin !== base.origin)
      throw new Error(`refused a URL outside the registry: ${url.href}`);
    const response = await fetcher(url, {
      headers: token === undefined ? {} : { authorization: `Bearer ${token}` },
    });
    return response;
  };
  return {
    async item(name) {
      const response = await get(new URL(`-/stackra/v1/catalogue/${name}`, base));
      if (response.status === 404) return null;
      if (!response.ok) throw new Error(`${name}: the catalogue answered ${response.status}`);
      const parsed = CATALOGUE_ITEM_SCHEMA.safeParse(await response.json());
      if (parsed.success) return parsed.data;
      // One line, the first broken field only: the full zod issue list is no help to the person running `add`.
      const [issue] = parsed.error.issues;
      const where =
        issue === undefined || issue.path.length === 0
          ? ""
          : ` at ${issue.path.map(String).join(".")}`;
      throw new Error(
        `${name}: cannot read the registry's catalogue answer${where} (${issue?.message ?? "invalid"}); update @stackra/cli, or report it if it is current`,
      );
    },
    async tarball(name, version) {
      const manifest = await get(new URL(`${name}/${encodeURIComponent(version)}`, base));
      if (!manifest.ok)
        throw new Error(`${name}@${version}: the registry answered ${manifest.status}`);
      const { dist } = (await manifest.json()) as {
        dist?: { tarball?: unknown; integrity?: unknown };
      };
      if (typeof dist?.tarball !== "string" || typeof dist.integrity !== "string") {
        throw new TypeError(
          `${name}@${version}: the manifest has no dist.tarball or dist.integrity`,
        );
      }
      const file = await get(tarballUrl(dist.tarball, name, base));
      if (!file.ok) throw new Error(`${name}@${version}: the tarball answered ${file.status}`);
      const bytes = new Uint8Array(await file.arrayBuffer());
      const integrity = `sha512-${createHash("sha512").update(bytes).digest("base64")}`;
      if (integrity !== dist.integrity) {
        throw new Error(`${name}@${version}: the tarball does not match its integrity`);
      }
      return { bytes, integrity };
    },
  };
}

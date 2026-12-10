/**
 * Stackra file contract:
 * Purpose: `handleCover`: `GET /-/stackra/v1/cover/@scope/name/<version>`, the browser cards' declared covers
 *          (STA-3826): the image file a version names in its package.json `stackra.cover` (or `stackra.icon`), read
 *          from that version's stored tarball the first time, then kept in R2 under `covers/@scope/name/<version>` so
 *          later reads never unpack the tarball again. A version is immutable, so the answer is cached for a year
 *          (`IMMUTABLE`) by the browser and the edge.
 * Boundary: reads only; never proxies or fetches anything. Only an `open` scope's listed package is served (its
 *           tarball is public already): a `licensed` scope, an `internal` scope or name, an unknown version, a
 *           version that declares no image (`coverPathOf`), a file that is not in the tarball or one larger than
 *           REGISTRY_MAX_COVER_BYTES is npm's 404. The image is served with its own type (`COVER_TYPES`), `nosniff`
 *           and a sandboxing CSP, so an SVG opened on its own runs no script and loads nothing; through the page's
 *           `<img>` it never could. The R2 copy is written after the answer (`defer`) and only once.
 *           The route is public, so unpacking is bounded (STA-3976 F5): a first read is counted against the client's
 *           unpack rate limit before the gunzip (over it: 429), the archive is read up to
 *           REGISTRY_MAX_BROWSE_UNPACKED_BYTES only, and a version whose cover cannot be served is remembered in KV
 *           (`browse:cover-none:…`), so its tarball is never unpacked twice.
 * Runtime: worker
 * Governing contract: ADR 0453 (decisions 3, 5 and 13: open reads are public and cached; decision 19 as amended
 *                     2026-12-09); STA-3826.
 */
import { coverPathOf } from "#src/browse/cover-path-of";
import { listedPackage } from "#src/catalogue/listed-package";
import { IMMUTABLE } from "#src/constants/immutable.constant";
import { clientKey } from "#src/http/client-key";
import { failure } from "#src/http/failure";
import type { Bytes } from "#src/interfaces/bytes.type";
import type { RegistryDeps } from "#src/interfaces/registry-deps.interface";
import { tarballKey } from "#src/npm/tarball-key";
import { readTarball } from "#src/publish/read-tarball";

/** The KV key that remembers a version with no servable cover, so its tarball is never unpacked again. */
const noCoverKey = (name: string, version: string): string =>
  `browse:cover-none:${name}@${version}`;

/** The R2 key of one version's extracted cover. */
const coverKey = (name: string, version: string): string => `covers/${name}/${version}`;

/** The headers of a served cover: its type, a year of caching, and nothing it could run or load. */
const coverHeaders = (type: string, size: number): Record<string, string> => ({
  "content-type": type,
  "content-length": String(size),
  "cache-control": IMMUTABLE,
  // An SVG opened directly is a document: `sandbox` and `default-src 'none'` stop any script or request in it.
  "content-security-policy": "default-src 'none'; style-src 'unsafe-inline'; sandbox",
  "x-content-type-options": "nosniff",
  "cross-origin-resource-policy": "same-origin",
});

/**
 * One version's declared cover or icon, or 404.
 *
 * @example
 * await handleCover(deps, request, "@stackra/core", "0.1.0"); // 200 image/png, or 404 when it declares none
 */
export async function handleCover(
  deps: RegistryDeps,
  request: Request,
  name: string,
  version: string,
): Promise<Response> {
  // The same listing rule as the catalogue, narrowed to `open` scopes: a Pro file is never served without a licence.
  if ((await listedPackage(deps, name, ["open"])) === null) return failure(404, "not_found");
  const row = await deps.store.version(name, version);
  if (row === null) return failure(404, "not_found");
  const manifest = JSON.parse(row.manifest) as { stackra?: Record<string, unknown> };
  const declared = coverPathOf(manifest.stackra ?? {});
  if (declared === null) return failure(404, "not_found");

  // Kept from an earlier read: stream it straight from R2.
  const key = coverKey(name, version);
  const stored = await deps.tarballs.get(key);
  if (stored !== null)
    return new Response(stored.body, { headers: coverHeaders(declared.type, stored.size) });

  // Known to have no servable cover: never unpack again.
  const none = noCoverKey(name, version);
  if ((await deps.cache.get(none)) !== null) return failure(404, "not_found");
  // First read: counted against the client's unpack budget before the R2 read and the gunzip.
  if (!(await deps.limits.unpack.limit({ key: clientKey(request) })).success)
    return failure(429, "rate_limited: too many cover reads from this address", {
      "retry-after": "60",
    });
  const object = await deps.tarballs.get(tarballKey(name, version));
  if (object === null) return failure(404, "not_found");
  let kept: Bytes | undefined;
  try {
    const bytes = new Uint8Array(await new Response(object.body).arrayBuffer());
    ({ kept } = await readTarball(bytes, deps.settings.maxBrowseUnpackedBytes, declared.path));
  } catch {
    // Unreadable, or larger than the browse bound: no cover, remembered below like a missing file.
    kept = undefined;
  }
  if (kept === undefined || kept.length > deps.settings.maxCoverBytes) {
    // A version is immutable, so "no servable cover" never changes: remember it, written after the answer.
    deps.defer(deps.cache.put(none, "1"));
    return failure(404, "not_found");
  }
  const cover = kept;
  // Written once, after the answer: a version's cover never changes, so a second writer stores the same bytes.
  deps.defer(
    deps.tarballs
      .head(key)
      .then((existing) => (existing === null ? deps.tarballs.put(key, cover) : null)),
  );
  return new Response(cover, { headers: coverHeaders(declared.type, cover.length) });
}

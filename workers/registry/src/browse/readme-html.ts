/**
 * Stackra file contract:
 * Purpose: `readmeHtml`: one version's README as HTML, read from its tarball in R2 once and kept in KV (a version is
 *          immutable, so the entry never goes stale); "" when the version has no README or no tarball.
 * Boundary: reads only; read rules are the caller's (the browser calls it only when the request may read the name).
 *           The page is public, so unpacking is bounded (STA-3976 F5): a cache miss is counted against the client's
 *           unpack rate limit before the gunzip (over it, the page shows no README this time and nothing is cached),
 *           the archive is read up to REGISTRY_MAX_BROWSE_UNPACKED_BYTES only, and every outcome, an unreadable or
 *           oversized archive included, is cached, so one version is unpacked at most once.
 * Runtime: worker
 * Governing contract: ADR 0453 (decisions 3, 7 and 19, as amended 2026-12-09).
 */
import { renderMarkdown } from "#src/browse/render-markdown";
import { clientKey } from "#src/http/client-key";
import type { RegistryDeps } from "#src/interfaces/registry-deps.interface";
import { tarballKey } from "#src/npm/tarball-key";
import { readTarball } from "#src/publish/read-tarball";

/**
 * One version's README as HTML, or "" when it has none.
 *
 * @example
 * await readmeHtml(deps, request, "@stackra/core", "0.1.0"); // "<h1 id=…"
 */
export async function readmeHtml(
  deps: RegistryDeps,
  request: Request,
  name: string,
  version: string,
): Promise<string> {
  const key = `browse:readme:${name}@${version}`;
  const cached = await deps.cache.get(key);
  if (cached !== null) return cached;
  // Counted before any R2 read or gunzip: over the limit, this answer has no README and nothing is cached.
  if (!(await deps.limits.unpack.limit({ key: clientKey(request) })).success) return "";
  const object = await deps.tarballs.get(tarballKey(name, version));
  if (object === null) return "";
  let html: string;
  try {
    const bytes = new Uint8Array(await new Response(object.body).arrayBuffer());
    const { readme } = await readTarball(bytes, deps.settings.maxBrowseUnpackedBytes);
    html = readme === undefined ? "" : renderMarkdown(readme);
  } catch {
    // Unreadable, or larger than the browse bound: no README, and the "" is cached so it is never unpacked again.
    html = "";
  }
  await deps.cache.put(key, html);
  return html;
}

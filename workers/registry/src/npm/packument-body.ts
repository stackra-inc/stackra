/**
 * Stackra file contract:
 * Purpose: `packumentBody`: the packument body of a package, from KV or rendered (and then stored); null for an
 *          unknown package. The package row is read from D1 first, and its revision names the KV key, so a cached
 *          body is never older than the row (STA-2154). KV is a cache: a failed read renders, a failed write is logged.
 * Boundary: rendering and the KV cache only; read rules are the caller's.
 * Runtime: worker
 * Governing contract: ADR 0453 (decisions 3, 4, 8 and 9); STA-2154.
 */
import type { RegistryDeps } from "#src/interfaces/registry-deps.interface";
import { packumentKey } from "#src/npm/packument-key";
import { renderPackument } from "#src/npm/render-packument";

/** Logs a failed KV call by its kind only: the key names a package, never a token. */
const logCacheFailure = (operation: string, error: unknown): void =>
  console.error(
    "stackra-registry",
    `packument cache ${operation} failed:`,
    error instanceof Error ? `${error.name}: ${error.message}` : "unknown error",
  );

/** The cached body under `key`, or null on a miss or a failed read (the caller renders from D1). */
async function cachedBody(deps: RegistryDeps, key: string): Promise<string | null> {
  try {
    return await deps.cache.get(key);
  } catch (error) {
    logCacheFailure("read", error);
    return null;
  }
}

/**
 * The packument body of a package, from KV or rendered (and then stored); null for an unknown package.
 *
 * The row is read before the versions and dist-tags, so a body rendered here holds at least what its revision names;
 * a write racing the render can only make it newer than its key, never older. The KV write runs after the answer
 * (`deps.defer`) with `settings.packumentCacheSeconds` to live: a failed write (KV allows one write per key per
 * second, so a burst of misses on a fresh revision can be refused) costs a render, never the request.
 *
 * @example
 * const body = await packumentBody(deps, "@stackra/core", false);
 */
export async function packumentBody(
  deps: RegistryDeps,
  name: string,
  abbreviated: boolean,
): Promise<string | null> {
  const pkg = await deps.store.package(name);
  if (pkg === null) return null;
  const key = packumentKey(name, abbreviated, pkg.rev);
  const cached = await cachedBody(deps, key);
  if (cached !== null) return cached;
  const [versions, distTags] = await Promise.all([
    deps.store.versions(name),
    deps.store.distTags(name),
  ]);
  const body = JSON.stringify(
    renderPackument(pkg, versions, distTags, deps.settings.host, abbreviated),
  );
  deps.defer(
    deps.cache
      .put(key, body, { expirationTtl: deps.settings.packumentCacheSeconds })
      .catch((error: unknown) => logCacheFailure("write", error)),
  );
  return body;
}

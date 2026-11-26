/**
 * Stackra file contract:
 * Purpose: `forgetLegacyPackument`: after a packument write, drops the two unversioned keys
 *          (`packument:<form>:<name>`) the registry used before STA-2154, so a Worker rolled back to that code, or still
 *          serving during a gradual rollout, never reads a body older than the write: it stored those keys with no
 *          expiry and only deleted them on its own writes.
 * Boundary: the KV cache only; deferred after the answer, and a failed delete is logged, never the request's failure.
 *           Kept for as long as `deploy-registry.yml` can roll back to a commit before STA-2154; removing it is a
 *           follow-up of STA-2154 once no rollback target reads the unversioned keys.
 * Runtime: worker
 * Governing contract: ADR 0453 (decisions 3 and 8); STA-2154.
 */
import type { RegistryDeps } from "#src/interfaces/registry-deps.interface";
import { logCacheFailure } from "#src/npm/log-cache-failure";

/** The unversioned key of one packument form, as the registry wrote it before STA-2154. */
const legacyKey = (name: string, abbreviated: boolean): string =>
  `packument:${abbreviated ? "abbreviated" : "full"}:${name}`;

/**
 * Drops both unversioned packument keys of `name` after the answer.
 *
 * @example
 * forgetLegacyPackument(deps, "@stackra/core"); // deletes packument:full:@stackra/core and packument:abbreviated:…
 */
export function forgetLegacyPackument(deps: RegistryDeps, name: string): void {
  deps.defer(
    Promise.all([
      deps.cache.delete(legacyKey(name, false)),
      deps.cache.delete(legacyKey(name, true)),
    ]).catch((error: unknown) => logCacheFailure("legacy delete", error)),
  );
}

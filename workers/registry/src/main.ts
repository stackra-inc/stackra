/**
 * Stackra file contract:
 * Purpose: the Worker entry of `stackra-registry` (ADR 0453): hands each request, with the registry's named cache, to
 *          `serveRegistry`, which builds `RegistryDeps` from the environment and answers it.
 * Boundary: wiring only.
 * Runtime: worker
 * Governing contract: ADR 0453 (decisions 2, 3, 13, 14 and 19); stackra-183 (STA-1335).
 */
import { serveRegistry } from "#src/http/serve-registry";
import type { EdgeCache } from "#src/interfaces/edge-cache.interface";
import type { RegistryEnv } from "#src/interfaces/registry-env.interface";
import type { WorkerContext } from "#src/interfaces/worker-context.interface";

/**
 * The registry's own cache name. A named cache is private to this Worker: the zone-wide `caches.default` is shared
 * with every other Worker on the zone, which could read or plant licence answers in it (STA-3976 F4).
 */
const LICENCE_CACHE = "stackra-registry-licences";

/** The Worker's module handlers: serves the registry API for each request. */
export default {
  async fetch(request: Request, env: RegistryEnv, ctx: WorkerContext): Promise<Response> {
    // This data centre's copy of the registry's named cache (opened per request: cheap, and never shared).
    const edge: EdgeCache = await caches.open(LICENCE_CACHE);
    return serveRegistry(request, env, ctx, edge);
  },
};

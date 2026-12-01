/**
 * Stackra file contract:
 * Purpose: `DEFAULT_EVICTION_POLICY`, the eviction policy gen declares a cache cluster it derives with: a cache
 *          evicts its least recently used key under memory pressure.
 * Boundary: a constant only; an adopted cluster never takes it silently (it states its own, or is declared
 *           elsewhere), and `encoreResourcesOf` locks it on a derived cluster's manifest row.
 * Runtime: isomorphic
 * Governing contract: ADR 0150 (decision 1); ADR 0124 (Encore is generated); STA-2935.
 */
import type { EncoreEvictionPolicy } from "@stackra/contracts";

/** The policy of a cluster gen derives: a cache's. */
export const DEFAULT_EVICTION_POLICY: EncoreEvictionPolicy = "allkeys-lru";

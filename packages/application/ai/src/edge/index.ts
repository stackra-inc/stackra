/**
 * Stackra file contract:
 * Purpose: Stand-in barrel: the `./edge` entry of @stackra/ai (ADR 0538 decision 14): the Durable Object thread store
 *          (`createDurableObjectThreadStore` over `ThreadStorage`), so an assistant served from a Cloudflare Durable
 *          Object resumes a dropped socket after its last `seq`, until `stackra gen` writes the entry barrels
 *          (STA-339).
 * Boundary: names each re-export and declares nothing. No Workers types: the storage is structural.
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decision 15); the STA-347 stand-in barrel decision; ADR 0538 (decision 14).
 */
export { createDurableObjectThreadStore } from "#edge/functions/create-durable-object-thread-store.function";
export type { ThreadStorage } from "#edge/types/thread-storage.type";

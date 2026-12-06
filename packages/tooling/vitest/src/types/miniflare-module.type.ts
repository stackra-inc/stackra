/**
 * Stackra file contract:
 * Purpose: `MiniflareModule`, the structural subset of the Miniflare module the `worker` tier harness uses: its
 *          `Miniflare` class.
 * Boundary: a type only.
 * Runtime: node
 * Governing contract: ADR 0542 (decision 10).
 */
import type { MiniflareInstance } from "./miniflare-instance.type.ts";

/** The structural subset of the Miniflare module the harness uses. */
export interface MiniflareModule {
  /** The Miniflare class. */
  readonly Miniflare: new (options: Record<string, unknown>) => MiniflareInstance;
}

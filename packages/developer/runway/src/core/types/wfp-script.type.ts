/**
 * Stackra file contract:
 * Purpose: `WfpScript`, what the destination reads of a user Worker in a dispatch namespace: its id, its etag, its
 *          tags (which carry the commit and the bundle hash the destination wrote), its last Durable Object migration
 *          tag and the classes its Durable Object bindings run.
 * Boundary: a type only. No binding value and no secret is part of it.
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (amendment of 2026-12-08).
 */

/** One live user Worker. */
export interface WfpScript {
  /** The script's name in its namespace. */
  readonly id: string;

  /** The content etag Cloudflare gives, when it gives one. */
  readonly etag?: string | undefined;

  /** The script's tags. */
  readonly tags: readonly string[];

  /** The last Durable Object migration tag applied, when any. */
  readonly migrationTag?: string | undefined;

  /** The classes its Durable Object namespace bindings run. */
  readonly classes: readonly string[];
}

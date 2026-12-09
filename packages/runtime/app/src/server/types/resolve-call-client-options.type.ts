/**
 * Stackra file contract:
 * Purpose: `ResolveCallClientOptions`, the second argument of `resolveCallClient`: the transport's own peer address, the
 *          host's trusted proxy header, the edge signing keys a forwarded address is verified under, its age window and
 *          a pinned now.
 * Boundary: a type only. The keys are a function, read only when the request carries a forwarded address, so a call
 *           without one never reads the key store.
 * Runtime: node
 * Governing contract: ADR 0217 (amendment of 2026-12-09, STA-3968); ADR 0437 (decision 4: the edge signing keys).
 */

/** Where the client's address may come from. */
export interface ResolveCallClientOptions {
  /** The transport's own peer address (the socket's, or `CF-Connecting-IP` on Workers); absent when it has none. */
  readonly remoteAddress?: string | undefined;

  /** A header the host's own proxy sets and a client cannot (`HttpConfig.clientAddressHeader`); empty or absent is none. */
  readonly trustedHeader?: string | undefined;

  /** The edge signing keys a forwarded address may be signed with, read only when the request carries one. */
  readonly keys?: (() => Promise<readonly string[]>) | undefined;

  /** How old a forwarded signature may be, either side of now, in seconds; 60 as the edge headers' window. */
  readonly maxAgeSeconds?: number;

  /** Now, in milliseconds since the epoch (a test pins it). */
  readonly now?: number;
}

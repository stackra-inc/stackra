/**
 * Stackra file contract:
 * Purpose: `ServedCallClient`, the network client a served call came from (its address and user agent), which the
 *          transport hands the action pipeline as the call's `client` (`CallClient` in `@stackra/actions`, the same
 *          fields): the pipeline keys an anonymous caller's rate limits by its address (STA-3968) and hands it to
 *          `ctx.client`.
 * Boundary: a type only, so this package depends on no `@stackra/actions` type. The address comes from the transport or
 *           a verified edge signature (`resolveCallClient`), never from request input. It is personal data: kept by no
 *           port and no audit entry.
 * Runtime: node
 * Governing contract: ADR 0136 (decision 1: the handler context); ADR 0217 (amendment of 2026-12-09, STA-3968).
 */

/** Where one served call came from on the network. */
export interface ServedCallClient {
  /** The client's IP address (`203.0.113.7`, `2001:db8::1`). */
  readonly address: string;

  /** The `User-Agent` the client sent, when it sent one. */
  readonly userAgent?: string;
}

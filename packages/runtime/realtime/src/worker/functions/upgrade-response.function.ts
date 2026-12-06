/**
 * Stackra file contract:
 * Purpose: `upgradeResponse(client, headers?)`, the 101 answer that hands a WebSocket pair's client end to the caller
 *          of a Workers upgrade request.
 * Boundary: builds a Workers-only `Response` (status 101 with `webSocket`), which Node's `Response` refuses, so tests
 *           mock this file. No Cloudflare type package is imported.
 * Runtime: worker
 * Governing contract: ADR 0542 (decisions 4 and 5).
 */

/**
 * The 101 answer that upgrades the caller's request to `client`, with `headers`.
 *
 * @example
 * return upgradeResponse(client, { "x-stackra-realtime-joined": "1" });
 */
export function upgradeResponse(client: unknown, headers?: HeadersInit): Response {
  // reason: `webSocket` is a Workers extension of ResponseInit that the DOM types do not declare
  return new Response(null, { status: 101, webSocket: client, headers } as ResponseInit);
}

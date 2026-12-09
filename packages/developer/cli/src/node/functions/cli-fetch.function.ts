/**
 * Stackra file contract:
 * Purpose: `cliFetch(name, timeout)`, the `fetch` a CLI function calls a remote server with: `outboundFetch` with a
 *          call-site name and the timeout the caller chose (from `CLI_OUTBOUND_TIMEOUTS`), in the shape of the global
 *          `fetch`, so a function that took a replaceable `fetch` keeps its signature.
 * Boundary: adds nothing to the request: its headers, body, `signal` and `redirect` pass through. Retries follow
 *           `outboundFetch` (only a request safe to repeat, once). Never reads the CLI's configuration or secrets.
 * Runtime: node
 * Governing contract: ADR 0260 (amendment 2026-12-09, STA-3923).
 */
import type { Duration } from "@stackra/contracts";
import { outboundFetch } from "@stackra/transport";

/**
 * Builds the timed `fetch` of one CLI call site.
 *
 * @param name - the call site, `cli.<what>` in snake case, for observers and metrics (`cli.registry`).
 * @param timeout - the time each attempt is given for its response headers.
 * @returns a `fetch` that throws `request_timed_out` when the server does not answer in time.
 * @example
 * export function httpCatalogueClient(access: RegistryAccess, fetcher = cliFetch("cli.registry", Duration.seconds(10)))
 */
export function cliFetch(name: string, timeout: Duration): typeof fetch {
  return (input, init) => outboundFetch(input, { ...init, name, timeout });
}

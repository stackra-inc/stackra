/**
 * Stackra file contract:
 * Purpose: `providerFetch(name, timeout?)`, the `fetch` every runway provider driver calls its API with: the one place
 *          that turns "a driver's HTTP call" into an `outboundFetch` with a name and the configured provider timeout,
 *          so no driver carries its own copy of a timeout (or none at all).
 * Boundary: the timeout is `RunwayConfig.providerTimeout` (default `30s`, from the shipped `RunwayConfig$`); a host that
 *           holds the configuration passes `config.providerTimeout`, a driver built bare gets the shipped default.
 *           It returns the `typeof fetch` the drivers already expose as a replaceable field, so a test still sets
 *           `driver.fetch = fake` and never reaches the network. It adds no header and reads no secret; the caller's
 *           own `signal` and `redirect` pass through untouched. Retries follow `outboundFetch`: only a request that is
 *           safe to repeat, once, after a network failure, a timeout, a 429 or a 503.
 * Runtime: node
 * Governing contract: ADR 0260 (amendment 2026-12-09, STA-3923); ADR 0352 (decision 3: the providers).
 */
import type { Duration } from "@stackra/contracts";
import { outboundFetch } from "@stackra/transport";

import { PROVIDER_TIMEOUTS } from "#node/constants/provider-timeouts.constant";

/**
 * Builds the `fetch` of one provider call site.
 *
 * @param name - the call site, `runway.<what>` in snake case, for observers and metrics (`runway.sentry_projects`).
 * @param timeout - the time each attempt is given for its response headers; `RunwayConfig.providerTimeout` when the
 *                  caller has the configuration, the shipped `30s` default when absent.
 * @returns a `fetch` that sends through `outboundFetch`, throwing `request_timed_out` when the provider does not answer.
 * @example
 * export class SentryApiProjectsDriver extends Driver(SentryProjects) {
 *   fetch: typeof fetch = providerFetch("runway.sentry_projects");
 * }
 */
export function providerFetch(
  name: string,
  timeout: Duration = PROVIDER_TIMEOUTS.provider,
): typeof fetch {
  return (input, init) => outboundFetch(input, { ...init, name, timeout });
}

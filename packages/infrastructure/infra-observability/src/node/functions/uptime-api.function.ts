/**
 * Stackra file contract:
 * Purpose: `uptimeApi(token, fetcher)`, the small Better Stack Uptime API client the API fallback uses
 *          (`listUptimeMonitors`, `applyUptimeMonitors`): `list()` reads every monitor of the account, following the
 *          API's pagination; `create(spec)` and `update(id, spec)` write one. The fallback exists because the Better
 *          Stack MCP tools failed to load at Tanel's launch and blocked the monitors (STA-3706).
 * Boundary: talks to `https://uptime.betterstack.com/api/v2` only, with the token as a bearer header; never logs or
 *           returns the token. A `pagination.next` link the API returns is followed only when it stays on that origin:
 *           any other link throws an `Error` before a request is made, so the token is never sent anywhere else.
 *           A refused call throws `UptimeApiError`. `fetcher` is `outboundFetch` by default, bounded by
 *           `timeout` (`InfraObservabilityConfig.uptimeTimeout`, 10 s unless the caller passes the configured one), so a
 *           Better Stack that never answers is `request_timed_out`; a test passes a fake.
 * Runtime: node
 * Governing contract: ADR 0185 (decision 1: Better Stack runs on-call); STA-3706; ADR 0260 (amendment 2026-12-09,
 *                     STA-3923: the calls are timed).
 */
import type { Duration } from "@stackra/contracts";
import { outboundFetch } from "@stackra/transport";

import { InfraObservabilityConfig$ } from "#core/constants/infra-observability-config-schema.constant";
import { UptimeApiError } from "#core/errors/uptime-api.error";
import type { UptimeMonitorSpec } from "#core/types/uptime-monitor-spec.type";

/** The shipped time of one call (`InfraObservabilityOptions.uptimeTimeout`), read from the schema that defines it. */
const DEFAULT_TIMEOUT: Duration = InfraObservabilityConfig$.parse({}).uptimeTimeout;

/** The Uptime API's base URL. */
const BASE = "https://uptime.betterstack.com";

/** One monitor as the API lists it. */
type ApiMonitor = { readonly id: string; readonly attributes: Readonly<Record<string, unknown>> };

/** A page of the monitor list. */
type ApiPage = {
  readonly data?: readonly ApiMonitor[];
  readonly pagination?: { readonly next?: string | null };
};

/**
 * A client for the Uptime API's monitors.
 *
 * @param token - the Better Stack Uptime API token (from the vault, never a file).
 * @param fetcher - the fetch to use; `outboundFetch` bounded by `timeout` by default.
 * @param timeout - the time each call is given for its response headers (`InfraObservabilityConfig.uptimeTimeout`);
 *                  the shipped 10 s when absent. Unused when `fetcher` is given.
 * @returns the three calls the fallback needs.
 * @example
 * const monitors = await uptimeApi(process.env.BETTERSTACK_UPTIME_API_TOKEN ?? "").list();
 */
export function uptimeApi(
  token: string,
  fetcher?: typeof fetch,
  timeout: Duration = DEFAULT_TIMEOUT,
): {
  readonly list: () => Promise<ApiMonitor[]>;
  readonly create: (spec: UptimeMonitorSpec) => Promise<void>;
  readonly update: (id: string, spec: UptimeMonitorSpec) => Promise<void>;
} {
  // A test's fake, else the timed outbound call.
  const send: typeof fetch =
    fetcher ??
    ((input, init) =>
      outboundFetch(input, { ...init, name: "infra_observability.uptime_api", timeout }));
  /** One call; throws `UptimeApiError` unless the API answered 2xx. */
  const call = async (method: string, url: string, body?: unknown): Promise<unknown> => {
    const response = await send(url, {
      method,
      headers: {
        authorization: `Bearer ${token}`,
        ...(body === undefined ? {} : { "content-type": "application/json" }),
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    const text = await response.text();
    if (!response.ok) {
      let detail: string;
      try {
        const parsed = JSON.parse(text) as { errors?: unknown };
        detail = Array.isArray(parsed.errors)
          ? String(parsed.errors[0] ?? "")
          : JSON.stringify(parsed.errors ?? "");
      } catch {
        // Not JSON (a proxy's HTML page): the status alone says enough.
        detail = "";
      }
      throw new UptimeApiError(
        method,
        new URL(url).pathname,
        response.status,
        detail.replaceAll('"', ""),
      );
    }
    return text === "" ? {} : (JSON.parse(text) as unknown);
  };
  return {
    async list() {
      const monitors: ApiMonitor[] = [];
      let next: string | null | undefined = `${BASE}/api/v2/monitors?per_page=250`;
      // Follow `pagination.next` until the API says there is no next page.
      while (typeof next === "string" && next !== "") {
        // The next link comes from the response; the bearer token goes only to the API's own origin.
        let origin: string;
        try {
          origin = new URL(next).origin;
        } catch {
          origin = "";
        }
        if (origin !== BASE)
          throw new Error(
            `Better Stack's monitor list pointed its next page outside ${BASE}; it was not followed, so the token stayed here`,
          );
        const page = (await call("GET", next)) as ApiPage;
        monitors.push(...(page.data ?? []));
        next = page.pagination?.next;
      }
      return monitors;
    },
    async create(spec) {
      await call("POST", `${BASE}/api/v2/monitors`, spec);
    },
    async update(id, spec) {
      await call("PATCH", `${BASE}/api/v2/monitors/${encodeURIComponent(id)}`, spec);
    },
  };
}

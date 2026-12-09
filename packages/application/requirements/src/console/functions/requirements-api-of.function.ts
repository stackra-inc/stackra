/**
 * Stackra file contract:
 * Purpose: `requirementsApiOf(options)`, the Requirements Center's HTTP client for the console page: the list query and
 *          the six write actions of `@stackra/requirements`, on their generated routes.
 * Boundary: `outboundFetch` from `@stackra/transport` (the console line has no client transport for a package page
 *           yet), so every call has a time limit: `options.timeout`, `OUTBOUND_DEFAULTS.timeout` (10 seconds) when the
 *           host passes none; this browser entry has no configuration class of its own to read it from. A read is
 *           repeated once after a transient failure; a write is a `PUT`, which is idempotent by definition, so it may
 *           be repeated too. Every call carries the session's bearer token, which decides the scope on the server; no
 *           call names a scope. A non-2xx answer throws `Error` with the status, and the page shows its own words for
 *           it, never the server's text; a timeout or an unreachable server throws the transport's catalogued refusal
 *           (`request_timed_out`, `upstream_unreachable`). The write actions are transitions, so they are `PUT`.
 * Runtime: browser
 * Governing contract: ADR 0098 (actions); `.agents/rules/http-conventions.md`; STA-3735; ADR 0260 (amendment
 *                     2026-12-09, STA-3923: the call is bounded).
 */
import type { Duration } from "@stackra/contracts";
import { outboundFetch } from "@stackra/transport";
import type { Transport } from "@stackra/transport";

import type { RequirementsApi } from "#console/types/requirements-api.type";
import type { StoreChecklist } from "#core/types/store-checklist.type";

/** The path of one requirement's action. */
const of = (id: string, action: string) => `app/requirements/${encodeURIComponent(id)}/${action}`;

/**
 * Binds the client to an API base and a session.
 *
 * @example
 * const api = requirementsApiOf({ base: record.api, token: session.token });
 * const { checklists } = await api.list();
 */
export function requirementsApiOf(options: {
  readonly base?: string | undefined;
  readonly token?: string | undefined;
  /** The time each call gets for the server's response headers; `OUTBOUND_DEFAULTS.timeout` when absent. */
  readonly timeout?: Duration;
  /** The terminal fetch, for tests; the global `fetch`, read on every call, when absent. */
  readonly fetch?: Transport;
}): RequirementsApi {
  const base = options.base ?? "/";
  /** One call: JSON in and out, the bearer token, a thrown error for a non-2xx status. */
  const call = async (method: "GET" | "PUT", path: string, body?: object): Promise<unknown> => {
    const response = await outboundFetch(`${base}${path}`, {
      name: "requirements.console_api",
      ...(options.timeout === undefined ? {} : { timeout: options.timeout }),
      ...(options.fetch === undefined ? {} : { fetch: options.fetch }),
      method,
      headers: {
        accept: "application/json",
        ...(body === undefined ? {} : { "content-type": "application/json" }),
        ...(options.token === undefined ? {} : { authorization: `Bearer ${options.token}` }),
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    if (!response.ok) throw new Error(`requirements_http_${response.status}`);
    return response.status === 204 ? null : response.json();
  };
  return {
    list: async () =>
      (await call("GET", "app/requirements")) as {
        catalogueVersion: string;
        checklists: StoreChecklist[];
      },
    start: (id) => call("PUT", of(id, "start"), {}),
    attest: (id, answer) => call("PUT", of(id, "attest"), { answer }),
    wait: (id, note) => call("PUT", of(id, "waiting"), { note: note ?? null }),
    complete: (id) => call("PUT", of(id, "complete"), {}),
    check: (id) => call("PUT", of(id, "check"), {}),
    support: async (id, message) =>
      ((await call("PUT", of(id, "support"), { message })) as { conversationId: string })
        .conversationId,
  };
}

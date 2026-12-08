/**
 * Stackra file contract:
 * Purpose: `requirementsApiOf(options)`, the Requirements Center's HTTP client for the console page: the list query and
 *          the six write actions of `@stackra/requirements`, on their generated routes.
 * Boundary: browser `fetch` only (the console line has no client transport for a package page yet). Every call carries
 *           the session's bearer token, which decides the scope on the server; no call names a scope. A non-2xx answer
 *           throws `Error` with the status, and the page shows its own words for it, never the server's text. The
 *           write actions are transitions, so they are `PUT`.
 * Runtime: browser
 * Governing contract: ADR 0098 (actions); `.agents/rules/http-conventions.md`; STA-3735.
 */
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
  readonly fetch?: typeof fetch;
}): RequirementsApi {
  const base = options.base ?? "/";
  const send = options.fetch ?? ((...args: Parameters<typeof fetch>) => fetch(...args));
  /** One call: JSON in and out, the bearer token, a thrown error for a non-2xx status. */
  const call = async (method: "GET" | "PUT", path: string, body?: object): Promise<unknown> => {
    const response = await send(`${base}${path}`, {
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

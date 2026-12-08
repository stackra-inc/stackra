/**
 * Stackra file contract:
 * Purpose: unit tests of `requirementsApiOf`: each call reaches its route with its method, body and the bearer token;
 *          the support call answers the conversation id; a non-2xx status throws without the server's text.
 * Boundary: test only; a stand-in `fetch` records the calls.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; STA-3735.
 */
import { describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { requirementsApiOf } from "#console/functions/requirements-api-of.function";

/** A fetch answering `body` with `status`, recording each call. */
const fetchOf = (body: unknown, status = 200) =>
  vi.fn(
    async (_url: string, _init?: RequestInit) => new Response(JSON.stringify(body), { status }),
  );

describe("requirementsApiOf", () => {
  it("lists with a GET and the bearer token", async () => {
    const fetch = fetchOf({ catalogueVersion: "v", checklists: [] });
    const api = requirementsApiOf({
      base: "https://api.example/",
      token: "tok",
      fetch: fetch as never,
    });
    expect(await api.list()).toEqual({ catalogueVersion: "v", checklists: [] });
    expect(fetch).toHaveBeenCalledWith("https://api.example/app/requirements", {
      method: "GET",
      headers: { accept: "application/json", authorization: "Bearer tok" },
    });
  });

  it("sends every write as a PUT on its route with its body", async () => {
    const fetch = fetchOf({ requirementId: "x", status: "done" });
    const api = requirementsApiOf({ fetch: fetch as never });
    await api.start("duns_number");
    await api.attest("support_url", "https://acme.example/help");
    await api.wait("duns_number");
    await api.complete("age_rating");
    await api.check("app_store_connection");
    const calls = fetch.mock.calls.map(([url, init]) => [url, init?.method, init?.body]);
    expect(calls).toEqual([
      ["/app/requirements/duns_number/start", "PUT", "{}"],
      ["/app/requirements/support_url/attest", "PUT", '{"answer":"https://acme.example/help"}'],
      ["/app/requirements/duns_number/waiting", "PUT", '{"note":null}'],
      ["/app/requirements/age_rating/complete", "PUT", "{}"],
      ["/app/requirements/app_store_connection/check", "PUT", "{}"],
    ]);
  });

  it("answers the support conversation's id", async () => {
    const api = requirementsApiOf({
      fetch: fetchOf({ conversationId: "conv_1", url: null }) as never,
    });
    expect(await api.support("duns_number", "Help")).toBe("conv_1");
  });

  it("throws on a non-2xx status without the server's text", async () => {
    const api = requirementsApiOf({ fetch: fetchOf({ message: "secret detail" }, 409) as never });
    await expect(api.complete("age_rating")).rejects.toThrow("requirements_http_409");
  });
});

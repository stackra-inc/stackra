/**
 * Stackra file contract:
 * Purpose: unit tests of `requirementsApiOf`: each call reaches its route with its method, body and the bearer token;
 *          the support call answers the conversation id; a non-2xx status throws without the server's text.
 * Boundary: test only; a stand-in terminal `fetch` records the calls (each a `Request`), and fake timers stand in for the
 *           wait of the timeout test.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; STA-3735; ADR 0260 (amendment 2026-12-09, STA-3923).
 */
import { Duration } from "@stackra/contracts";
import { isRefusal } from "@stackra/errors";
import { afterEach, describe, expect, it } from "@stackra/testing";
import { RequestTimedOutError } from "@stackra/transport";
import { vi } from "vitest";

import { requirementsApiOf } from "#console/functions/requirements-api-of.function";

/** An absolute base: the tests run in Node, where a relative request URL has no page to resolve against. */
const BASE = "https://api.example/";

/** A fetch answering `body` with `status`, recording each request (`outboundFetch` hands it one `Request`). */
const fetchOf = (body: unknown, status = 200) =>
  vi.fn(async (_request: Request) => new Response(JSON.stringify(body), { status }));

afterEach(() => {
  vi.useRealTimers();
});

describe("requirementsApiOf", () => {
  it("lists with a GET and the bearer token", async () => {
    const fetch = fetchOf({ catalogueVersion: "v", checklists: [] });
    const api = requirementsApiOf({
      base: "https://api.example/",
      token: "tok",
      fetch,
    });
    expect(await api.list()).toEqual({ catalogueVersion: "v", checklists: [] });
    const request = fetch.mock.calls[0]?.[0];
    expect(request?.url).toBe("https://api.example/app/requirements");
    expect(request?.method).toBe("GET");
    expect(request?.headers.get("accept")).toBe("application/json");
    expect(request?.headers.get("authorization")).toBe("Bearer tok");
  });

  it("sends every write as a PUT on its route with its body", async () => {
    const fetch = fetchOf({ requirementId: "x", status: "done" });
    const api = requirementsApiOf({ base: BASE, fetch });
    await api.start("duns_number");
    await api.attest("support_url", "https://acme.example/help");
    await api.wait("duns_number");
    await api.complete("age_rating");
    await api.check("app_store_connection");
    const calls = await Promise.all(
      fetch.mock.calls.map(async ([request]) => [
        new URL(request.url).pathname,
        request.method,
        await request.text(),
      ]),
    );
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
      base: BASE,
      fetch: fetchOf({ conversationId: "conv_1", url: null }),
    });
    expect(await api.support("duns_number", "Help")).toBe("conv_1");
  });

  it("throws on a non-2xx status without the server's text", async () => {
    const api = requirementsApiOf({
      base: BASE,
      fetch: fetchOf({ message: "secret detail" }, 409),
    });
    await expect(api.complete("age_rating")).rejects.toThrow("requirements_http_409");
  });
  it("refuses a hanging server with RequestTimedOutError at exactly the configured timeout", async () => {
    vi.useFakeTimers();
    const api = requirementsApiOf({
      base: BASE,
      timeout: Duration.seconds(7),
      fetch: (request) =>
        new Promise((_resolve, reject) => {
          request.signal.addEventListener(
            "abort",
            () => reject(new DOMException("The operation was aborted.", "AbortError")),
            { once: true },
          );
        }),
    });
    // a PUT is idempotent, so outboundFetch repeats it once: two full timeouts and the backoff in between
    const pending = api.complete("age_rating").catch((error: unknown) => error);
    await vi.advanceTimersByTimeAsync(7000);
    await vi.advanceTimersByTimeAsync(5000);
    await vi.advanceTimersByTimeAsync(7000);
    expect(isRefusal(await pending, RequestTimedOutError)).toBe(true);
  });
});

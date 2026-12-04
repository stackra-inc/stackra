/**
 * Stackra file contract:
 * Purpose: proves `exchangeDevCode` trades the fragment's one-time code for a session on a loopback host and keeps it
 *          for the tab; removes the code from the address bar in every case; drops the code unused on any other host
 *          (a tunnel); leaves no session after a refused or failed exchange; and answers the tab's earlier session when
 *          there is no code.
 * Boundary: the function alone, with a fake page, fetch and storage.
 * Runtime: browser (vitest, jsdom)
 * Governing contract: ADR 0436 (amendment of 2026-12-04, decision 7); ADR 0022 (test placement).
 */
import { describe, expect, it } from "vitest";

import { exchangeDevCode } from "../exchange-dev-code.function";

/** A fake page at `host` with `hash`, recording the history writes. */
function fakePage(host: string, hash: string) {
  const urls: string[] = [];
  return {
    urls,
    page: {
      location: { hostname: host, hash, pathname: "/notes", search: "?x=1" },
      history: { replaceState: (_: unknown, __: string, url: string) => void urls.push(url) },
    },
  };
}

/** A fake session storage. */
function fakeStorage(initial: Record<string, string> = {}) {
  const items = new Map(Object.entries(initial));
  return {
    items,
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, value),
  };
}

/** A fetch answering `body` (or failing), recording what was posted. */
function fakeFetch(ok: boolean, body: unknown, fail = false) {
  const posted: { url: string; body: string }[] = [];
  const fetch = async (url: string, init: { readonly body: string }) => {
    posted.push({ url, body: init.body });
    if (fail) throw new Error("offline");
    return { ok, json: async () => body };
  };
  return { fetch, posted };
}

describe("exchangeDevCode", () => {
  it("trades the code for a session on loopback and strips it from the address", async () => {
    const { page, urls } = fakePage("127.0.0.1", "#stackra-dev-code=abc&tab=2");
    const storage = fakeStorage();
    const { fetch, posted } = fakeFetch(true, { token: "dev-token" });
    expect(await exchangeDevCode(page, fetch, storage)).toEqual({ token: "dev-token" });
    expect(posted).toEqual([{ url: "/__stackra/dev/sign-in", body: '{"code":"abc"}' }]);
    expect(storage.items.get("stackra.dev.session")).toBe("dev-token");
    expect(urls).toEqual(["/notes?x=1#tab=2"]);
  });

  it("drops the code unused on a host that is not this machine", async () => {
    const { page, urls } = fakePage("dev.acme.trycloudflare.com", "#stackra-dev-code=abc");
    const { fetch, posted } = fakeFetch(true, { token: "dev-token" });
    expect(await exchangeDevCode(page, fetch, fakeStorage())).toEqual({});
    expect(posted).toEqual([]);
    expect(urls).toEqual(["/notes?x=1"]);
  });

  it("leaves no session after a refused or failed exchange", async () => {
    for (const { fetch } of [
      fakeFetch(false, { token: "x" }),
      fakeFetch(true, {}),
      fakeFetch(true, null, true),
    ]) {
      const storage = fakeStorage();
      expect(
        await exchangeDevCode(fakePage("localhost", "#stackra-dev-code=abc").page, fetch, storage),
      ).toEqual({});
      expect(storage.items.size).toBe(0);
    }
  });

  it("answers the tab's earlier session when there is no code", async () => {
    const { page, urls } = fakePage("localhost", "");
    const { fetch, posted } = fakeFetch(true, {});
    expect(
      await exchangeDevCode(page, fetch, fakeStorage({ "stackra.dev.session": "t0" })),
    ).toEqual({ token: "t0" });
    expect(posted).toEqual([]);
    expect(urls).toEqual([]);
  });
});

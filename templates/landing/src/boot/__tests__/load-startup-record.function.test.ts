/**
 * Stackra file contract:
 * Purpose: proves `loadStartupRecord` reads the inline record, else a static surface's `startup.json`, else answers a
 *          local record with no bundles; and refuses a record without product, locales or bundles, one whose `api` is
 *          not an http(s) URL, and a `startup.json` that answers an error other than 404.
 * Boundary: the function (and `readStartupRecord`, `checkStartupRecord` under it) on jsdom documents, a fake fetch.
 * Runtime: browser (vitest, jsdom)
 * Governing contract: ADR 0437 (decision 3); ADR 0436 (amendment of 2026-12-04, decision 4); ADR 0022.
 */
import { describe, expect, it } from "vitest";

import { loadStartupRecord } from "../load-startup-record.function";

/** A document whose head holds `json` as the startup record. */
function page(json?: string): Document {
  const doc = document.implementation.createHTMLDocument("t");
  doc.documentElement.lang = "ar";
  if (json !== undefined) {
    const script = doc.createElement("script");
    script.type = "application/json";
    script.id = "stackra-startup";
    script.textContent = json;
    doc.head.append(script);
  }
  return doc;
}

/** A fetch that answers `status` with `body` as `type` and records the URLs asked. */
function fetcher(status: number, body: unknown = {}, type = "application/json") {
  const asked: string[] = [];
  const fetch = async (url: string) => {
    asked.push(url);
    return {
      ok: status >= 200 && status < 300,
      status,
      headers: { get: (name: string) => (name === "content-type" ? type : null) },
      json: async () => body,
    };
  };
  return { fetch, asked };
}

const RECORD = {
  product: "acme",
  surface: "landing",
  scope: "scp_1",
  locales: { default: "en", enabled: ["en", "ar"] },
  api: "https://api.acme.test/",
  bundles: ["https://assets.example/acme/landing/0.1.0/landing.abc.js"],
};

describe("loadStartupRecord", () => {
  it("reads the inline record without fetching", async () => {
    const { fetch, asked } = fetcher(500);
    expect(await loadStartupRecord(page(JSON.stringify(RECORD)), "landing", fetch)).toEqual(RECORD);
    expect(asked).toEqual([]);
  });

  it("reads a static surface's startup.json", async () => {
    const { fetch, asked } = fetcher(200, RECORD);
    expect(await loadStartupRecord(page(), "landing", fetch)).toEqual(RECORD);
    expect(asked).toEqual(["./startup.json"]);
  });

  it("answers a local record when there is neither", async () => {
    expect(await loadStartupRecord(page(), "landing", fetcher(404).fetch)).toEqual({
      product: "local",
      surface: "landing",
      locales: { default: "ar", enabled: ["ar"] },
      bundles: [],
    });
  });

  it("runs alone when the host answers its HTML page for startup.json (an SPA fallback)", async () => {
    // Vite's dev and preview servers, and many static hosts, answer an unknown path with index.html and 200.
    const html = fetcher(200, undefined, "text/html; charset=utf-8");
    expect(await loadStartupRecord(page(), "landing", html.fetch)).toMatchObject({
      product: "local",
      bundles: [],
    });
  });

  it("refuses a startup.json that is neither JSON nor the HTML page, naming the type", async () => {
    await expect(
      loadStartupRecord(page(), "landing", fetcher(200, "x", "text/plain").fetch),
    ).rejects.toThrow(/startup\.json answered text\/plain, not JSON/);
  });

  it("refuses a malformed record, a bad api and a broken host", async () => {
    await expect(
      loadStartupRecord(page('{"product":"acme"}'), "landing", fetcher(404).fetch),
    ).rejects.toThrow(/bundles/);
    await expect(
      loadStartupRecord(page("not json"), "landing", fetcher(404).fetch),
    ).rejects.toThrow();
    await expect(
      loadStartupRecord(
        page(JSON.stringify({ ...RECORD, api: "javascript:alert(1)" })),
        "landing",
        fetcher(404).fetch,
      ),
    ).rejects.toThrow(/api/);
    await expect(loadStartupRecord(page(), "landing", fetcher(500).fetch)).rejects.toThrow(/500/);
  });
});

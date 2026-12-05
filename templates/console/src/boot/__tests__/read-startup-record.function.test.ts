/**
 * Stackra file contract:
 * Purpose: proves `readStartupRecord` reads the record the edge wrote into the page, answers nothing when the page
 *          holds none (the static file or the local record is `loadStartupRecord`'s next step), and refuses a record
 *          without product, locales or bundles.
 * Boundary: the function alone, on jsdom documents.
 * Runtime: browser (vitest, jsdom)
 * Governing contract: ADR 0437 (decision 3); ADR 0441 (amendment of 2026-12-04: static delivery); ADR 0022 (test
 *                     placement).
 */
import { describe, expect, it } from "vitest";

import { readStartupRecord } from "../read-startup-record.function";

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

describe("readStartupRecord", () => {
  it("reads the edge's record", () => {
    const record = {
      product: "acme",
      surface: "console",
      scope: "scp_1",
      locales: { default: "en", enabled: ["en", "ar"] },
      bundles: ["https://assets.example/acme/console/0.1.0/console.abc.js"],
    };
    expect(readStartupRecord(page(JSON.stringify(record)))).toEqual(record);
  });

  it("answers nothing when the page holds no record", () => {
    expect(readStartupRecord(page())).toBeUndefined();
  });

  it("refuses a record without product, locales or bundles", () => {
    expect(() => readStartupRecord(page('{"product":"acme"}'))).toThrow(/bundles/);
    expect(() => readStartupRecord(page("not json"))).toThrow();
  });
});

/**
 * Stackra file contract:
 * Purpose: proves `readPageDocument` reads the edge's `#stackra-document` JSON, answers `null` when the page holds
 *          none, and refuses text that is not JSON with an error naming the element.
 * Boundary: the function alone, on a jsdom document.
 * Runtime: browser (vitest, jsdom)
 * Governing contract: ADR 0440 (decision 3); ADR 0022 (test placement).
 */
import { describe, expect, it } from "vitest";

import { readPageDocument } from "../read-page-document.function";

/** A document whose head holds `text` as the page document, or nothing. */
const page = (text?: string): Document => {
  const html = document.implementation.createHTMLDocument("t");
  if (text !== undefined) {
    const script = html.createElement("script");
    script.type = "application/json";
    script.id = "stackra-document";
    script.textContent = text;
    html.head.append(script);
  }
  return html;
};

describe("readPageDocument", () => {
  it("reads the edge's document", () => {
    expect(readPageDocument(page('{"type":"statement"}'))).toEqual({ type: "statement" });
  });

  it("answers null when the page holds none", () => {
    expect(readPageDocument(page())).toBeNull();
  });

  it("refuses text that is not JSON", () => {
    expect(() => readPageDocument(page("not json"))).toThrow(/#stackra-document/);
  });
});

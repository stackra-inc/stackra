/**
 * Stackra file contract:
 * Purpose: proves `documentFor` draws the edge's document only on the path the page was served for, the bundles' seed
 *          page elsewhere (by normalised path), and nothing at a path with neither.
 * Boundary: the function alone.
 * Runtime: node (vitest)
 * Governing contract: ADR 0440 (decisions 3 and 5); ADR 0022 (test placement).
 */
import { describe, expect, it } from "vitest";

import { documentFor } from "../document-for.function";

const EDGE = { servedPath: "/about/", document: { type: "edge" } };
const PAGES = { "/": { type: "seed home" }, "/about": { type: "seed about" } };

describe("documentFor", () => {
  it("prefers the edge's document on the served path", () => {
    expect(documentFor("/About", EDGE, PAGES)).toEqual({ type: "edge" });
  });

  it("uses the seed page on any other path", () => {
    expect(documentFor("/", EDGE, PAGES)).toEqual({ type: "seed home" });
    expect(documentFor("/about", { servedPath: "/about", document: null }, PAGES)).toEqual({
      type: "seed about",
    });
  });

  it("answers undefined where there is neither", () => {
    expect(documentFor("/missing", EDGE, PAGES)).toBeUndefined();
    expect(documentFor("/constructor", { servedPath: "/", document: null }, {})).toBeUndefined();
  });
});

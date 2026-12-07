/**
 * Stackra file contract:
 * Purpose: unit tests of `designSearch`: the whole query as one name ranks first and `limit` is honoured; a prop typed as
 *          written finds its component; a keyword finds a component whose name shares no word with the query; a
 *          stray word in a description carries nothing alone; an unregistered part is found and marked; stopwords
 *          are dropped unless nothing else is left; an unmatched query returns nothing.
 * Boundary: test only; in-memory sources over the shared fixtures.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); STA-3660.
 */
import { describe, expect, it } from "@stackra/testing";

import { designSearch } from "#node/design/functions/design-search.function";

import { DESIGN_FIXTURES } from "./design-sources.fixture";

/** The shared fixtures this file uses. */
const { fakeSources } = DESIGN_FIXTURES;

/** The names of the results of a search. */
const names = (query: string, limit?: number): string[] =>
  (
    designSearch({ query, ...(limit === undefined ? {} : { limit }) }, fakeSources())[
      "results"
    ] as { name: string }[]
  ).map((result) => result.name);

describe("designSearch", () => {
  it("ranks the query written as one name first and honours limit", () => {
    expect(names("date picker")[0]).toBe("DatePicker");
    expect(names("Button")[0]).toBe("Button");
    expect(names("Button", 1)).toEqual(["Button"]);
    expect(designSearch({ query: "qqqqzzzz" }, fakeSources())).toMatchObject({
      total: 0,
      results: [],
    });
  });

  it("finds a component by a prop typed as written", () => {
    const doc = designSearch({ query: "isLoading" }, fakeSources());
    const results = doc["results"] as { name: string; matched: string[] }[];

    expect(results[0]?.name).toBe("Button");
    expect(results[0]?.matched).toContain("prop isLoading");
  });

  it("finds by keyword and stem, and a stray description word carries nothing alone", () => {
    const found = names("approve request");

    expect(found).toContain("DiffReview");
    expect(found).toContain("ApprovalCard");
    // RangeCalendar has only "on request" in its description: weak evidence must cover the whole query.
    expect(found).not.toContain("RangeCalendar");
    expect(names("loading placeholder")[0]).toBe("Skeleton");
  });

  it("marks an unregistered part and drops stopwords", () => {
    const doc = designSearch({ query: "the approval card" }, fakeSources());

    expect(doc["words"]).toEqual(["approval", "card"]);
    expect((doc["results"] as unknown[])[0]).toMatchObject({
      name: "ApprovalCard",
      registered: false,
      mark: "not in the registry",
      description: null,
    });
    // A query of stopwords only still answers with its words.
    expect(designSearch({ query: "the" }, fakeSources())["words"]).toEqual(["the"]);
  });
});

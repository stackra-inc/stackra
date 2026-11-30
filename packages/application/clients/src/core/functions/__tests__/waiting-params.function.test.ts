/**
 * Stackra file contract:
 * Purpose: unit tests of `waitingParams`: the route `:params` a query's input lacks (null, undefined or empty text), in
 *          path order; nothing for a query without a route or with every param present.
 * Boundary: test only; pure.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0260 (decision 4, amendment of 2026-11-30).
 */
import { HttpMethod } from "@stackra/contracts";
import { describe, expect, it } from "@stackra/testing";
import { z } from "zod";

import { queryRef } from "#core/functions/query-ref.function";
import { remoteQuery } from "#core/functions/remote-query.function";
import { waitingParams } from "#core/functions/waiting-params.function";

const TermReviewQuery = remoteQuery("reports.term.review@1", {
  input: z.object({ athleteId: z.string(), termId: z.string(), copy: z.string().optional() }),
  output: z.object({ attended: z.number() }),
  endpoint: { method: HttpMethod.Get, path: "/app/athletes/:athleteId/terms/:termId/review" },
});

class KpisQuery extends queryRef("orders.order.kpis@1", {
  input: z.object({ range: z.string() }),
  output: z.object({ orders: z.number() }),
}) {}

describe("waitingParams", () => {
  it("names every route param the input lacks, in path order", () => {
    expect(waitingParams(TermReviewQuery, { athleteId: null, termId: undefined })).toEqual([
      "athleteId",
      "termId",
    ]);
    expect(waitingParams(TermReviewQuery, { athleteId: "", termId: "trm_1" })).toEqual([
      "athleteId",
    ]);
  });

  it("waits for nothing once every param is there, whatever the other fields hold", () => {
    expect(waitingParams(TermReviewQuery, { athleteId: "ath_1", termId: 0, copy: null })).toEqual(
      [],
    );
  });

  it("waits for nothing when the query has no route", () => {
    expect(waitingParams(KpisQuery, { range: "today" })).toEqual([]);
  });

  it("reads an input that is not an object as holding no param", () => {
    expect(waitingParams(TermReviewQuery, undefined)).toEqual(["athleteId", "termId"]);
  });
});

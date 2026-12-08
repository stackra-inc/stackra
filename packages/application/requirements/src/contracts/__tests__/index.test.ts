/**
 * Stackra file contract:
 * Purpose: the export test of the `./contracts` entry of @stackra/requirements: the stand-in barrel exports exactly
 *          its values, so a file added without its export (or an export removed by mistake) fails here.
 * Boundary: test only; type-only exports are not runtime keys and are checked by typecheck.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0294 (decision 15).
 */
import { describe, expect, it } from "@stackra/testing";

import * as entry from "#contracts/index";

describe("@stackra/requirements/contracts", () => {
  it("exports exactly its values", () => {
    expect(Object.keys(entry).sort()).toEqual([
      "AttestationAnswerKind",
      "RequirementAuditKind",
      "RequirementCatalogueSource",
      "RequirementCheckKind",
      "RequirementChecker",
      "RequirementStatus",
      "RequirementStore",
      "StoreConnectionProbe",
      "StoreListingSource",
      "StuckReason",
      "SupportDesk",
    ]);
  });
});

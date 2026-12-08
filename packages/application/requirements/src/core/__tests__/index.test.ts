/**
 * Stackra file contract:
 * Purpose: the export test of the `.` entry of @stackra/requirements: the stand-in barrel exports exactly
 *          its values, so a file added without its export (or an export removed by mistake) fails here.
 * Boundary: test only; type-only exports are not runtime keys and are checked by typecheck.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0294 (decision 15).
 */
import { describe, expect, it } from "@stackra/testing";

import * as entry from "#core/index";

describe("@stackra/requirements", () => {
  it("exports exactly its values", () => {
    expect(Object.keys(entry).sort()).toEqual([
      "AttestationInvalidError",
      "CATALOGUE_OVERLAY_SCHEMA",
      "CHECK_MESSAGES",
      "CatalogueInvalidError",
      "LOCALIZED_TEXT_SCHEMA",
      "REQUIREMENT_CATALOGUE_SCHEMA",
      "REQUIREMENT_DEFINITION_SCHEMA",
      "REQUIREMENT_ID_SCHEMA",
      "REQUIREMENT_PACK_LOADERS",
      "RequirementBlockedError",
      "RequirementMoveRefusedError",
      "RequirementNotFoundError",
      "RequirementsOverview",
      "STORE_CHECKLIST_SCHEMA",
      "blockedByOf",
      "canMoveTo",
      "catalogueTextIn",
      "checkAnswer",
      "checklistOf",
      "connectionOutcome",
      "missingFor",
      "resolveCatalogue",
      "sameLegalName",
      "sellerOutcome",
      "stuckReasonOf",
      "teamOutcome",
    ]);
  });
});

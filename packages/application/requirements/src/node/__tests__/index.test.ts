/**
 * Stackra file contract:
 * Purpose: the export test of the `./node` entry of @stackra/requirements: the stand-in barrel exports exactly
 *          its values, so a file added without its export (or an export removed by mistake) fails here.
 * Boundary: test only; type-only exports are not runtime keys and are checked by typecheck.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0294 (decision 15).
 */
import { describe, expect, it } from "@stackra/testing";

import * as entry from "#node/index";

describe("@stackra/requirements/node", () => {
  it("exports exactly its values", () => {
    expect(Object.keys(entry).sort()).toEqual([
      "AppendOnlyRequirementAuditEntriesMigration",
      "AttestRequirementAction",
      "AttestRequirementInput",
      "BundledRequirementCatalogueSourceDriver",
      "CompleteRequirementAction",
      "CompleteRequirementInput",
      "ContactRequirementSupportAction",
      "ContactRequirementSupportInput",
      "ContactRequirementSupportOutput",
      "CreateRequirementsTablesMigration",
      "ListRequirementsInput",
      "ListRequirementsQuery",
      "ListStuckRequirementsInput",
      "ListStuckRequirementsQuery",
      "MarkRequirementWaitingAction",
      "MarkRequirementWaitingInput",
      "OutboxSupportDeskDriver",
      "PublishingGateService",
      "REQUIREMENTS_CONSOLE_PATH",
      "REQUIREMENTS_ENTITIES",
      "REQUIREMENTS_JOB_ACTOR",
      "RequirementAuditEntry",
      "RequirementCase",
      "RequirementCasePermissions",
      "RequirementCaseService",
      "RequirementCatalogueService",
      "RequirementCenterService",
      "RequirementChange",
      "RequirementCheckService",
      "RequirementHistory",
      "RequirementHistoryEntry",
      "RequirementHistoryInput",
      "RequirementHistoryQuery",
      "RequirementReminderDue",
      "RequirementState",
      "RequirementStatePermissions",
      "RequirementStateService",
      "RequirementStatusChanged",
      "RequirementSupportRequested",
      "RequirementsModule",
      "RequirementsSettings",
      "RunRequirementCheckAction",
      "RunRequirementCheckInput",
      "SendRequirementRemindersAction",
      "SendRequirementRemindersInput",
      "SendRequirementRemindersOutput",
      "StartRequirementAction",
      "StartRequirementInput",
      "StuckRequirementCase",
      "StuckRequirements",
      "UnconnectedStoreConnectionProbeDriver",
      "UnknownStoreListingSourceDriver",
      "requirementsGateOf",
    ]);
  });
});

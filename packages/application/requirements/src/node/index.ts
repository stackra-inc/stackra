/**
 * Stackra file contract:
 * Purpose: Stand-in barrel: the `./node` entry of @stackra/requirements (the root module, its settings, the
 *          permissions, the actions and the reminder job, the queries, their input and output schemas, the events, the
 *          models and migrations, the services, the shipped drivers and the publishing gate adapter) until
 *          `stackra gen` writes the entry barrels (STA-339).
 * Boundary: names each re-export and declares nothing. A host's manifest references the migrations as
 *           `{ from: "@stackra/requirements/node", class }`, never by `src/` path.
 * Runtime: node
 * Governing contract: ADR 0294 (decision 15); the STA-347 stand-in barrel decision.
 */
export { RequirementCasePermissions } from "#node/access/requirement-case.permissions";
export { RequirementStatePermissions } from "#node/access/requirement-state.permissions";
export { AttestRequirementAction } from "#node/actions/attest-requirement.action";
export { CompleteRequirementAction } from "#node/actions/complete-requirement.action";
export { ContactRequirementSupportAction } from "#node/actions/contact-requirement-support.action";
export { MarkRequirementWaitingAction } from "#node/actions/mark-requirement-waiting.action";
export { RunRequirementCheckAction } from "#node/actions/run-requirement-check.action";
export { SendRequirementRemindersAction } from "#node/actions/send-requirement-reminders.action";
export { StartRequirementAction } from "#node/actions/start-requirement.action";
export { REQUIREMENTS_CONSOLE_PATH } from "#node/constants/requirements-console-path.constant";
export { REQUIREMENTS_JOB_ACTOR } from "#node/constants/requirements-job-actor.constant";
export { CreateRequirementsTablesMigration } from "#node/database/migrations/0001-create-requirements-tables.migration";
export { AppendOnlyRequirementAuditEntriesMigration } from "#node/database/migrations/0002-append-only-requirement-audit-entries.migration";
export { BundledRequirementCatalogueSourceDriver } from "#node/drivers/bundled-requirement-catalogue-source.driver";
export { OutboxSupportDeskDriver } from "#node/drivers/outbox-support-desk.driver";
export { UnconnectedStoreConnectionProbeDriver } from "#node/drivers/unconnected-store-connection-probe.driver";
export { UnknownStoreListingSourceDriver } from "#node/drivers/unknown-store-listing-source.driver";
export { RequirementReminderDue } from "#node/events/requirement-reminder-due.event";
export { RequirementStatusChanged } from "#node/events/requirement-status-changed.event";
export { RequirementSupportRequested } from "#node/events/requirement-support-requested.event";
export { requirementsGateOf } from "#node/functions/requirements-gate-of.function";
export { RequirementAuditEntry } from "#node/models/requirement-audit-entry.model";
export { RequirementCase } from "#node/models/requirement-case.model";
export { RequirementState } from "#node/models/requirement-state.model";
export { ListRequirementsQuery } from "#node/queries/list-requirements.query";
export { ListStuckRequirementsQuery } from "#node/queries/list-stuck-requirements.query";
export { RequirementHistoryQuery } from "#node/queries/requirement-history.query";
export { RequirementsModule } from "#node/requirements.module";
export { RequirementsSettings } from "#node/requirements.settings";
export { AttestRequirementInput } from "#node/schemas/attest-requirement-input.schema";
export { CompleteRequirementInput } from "#node/schemas/complete-requirement-input.schema";
export { ContactRequirementSupportInput } from "#node/schemas/contact-requirement-support-input.schema";
export { ContactRequirementSupportOutput } from "#node/schemas/contact-requirement-support-output.schema";
export { ListRequirementsInput } from "#node/schemas/list-requirements-input.schema";
export { ListStuckRequirementsInput } from "#node/schemas/list-stuck-requirements-input.schema";
export { MarkRequirementWaitingInput } from "#node/schemas/mark-requirement-waiting-input.schema";
export { RequirementChange } from "#node/schemas/requirement-change.schema";
export { RequirementHistoryInput } from "#node/schemas/requirement-history-input.schema";
export { RequirementHistory } from "#node/schemas/requirement-history.schema";
export { RequirementHistoryEntry } from "#node/schemas/requirement-history-entry.schema";
export { RunRequirementCheckInput } from "#node/schemas/run-requirement-check-input.schema";
export { SendRequirementRemindersInput } from "#node/schemas/send-requirement-reminders-input.schema";
export { SendRequirementRemindersOutput } from "#node/schemas/send-requirement-reminders-output.schema";
export { StartRequirementInput } from "#node/schemas/start-requirement-input.schema";
export { StuckRequirementCase } from "#node/schemas/stuck-requirement-case.schema";
export { StuckRequirements } from "#node/schemas/stuck-requirements.schema";
export { PublishingGateService } from "#node/services/publishing-gate.service";
export { RequirementCaseService } from "#node/services/requirement-case.service";
export { RequirementCatalogueService } from "#node/services/requirement-catalogue.service";
export { RequirementCenterService } from "#node/services/requirement-center.service";
export { RequirementCheckService } from "#node/services/requirement-check.service";
export { RequirementStateService } from "#node/services/requirement-state.service";
export type { ChangeContext } from "#node/types/change-context.type";
// The entity list gen writes for the module, which a hosting service registers (STA-1793).
export { REQUIREMENTS_ENTITIES } from "#node/entities.gen";

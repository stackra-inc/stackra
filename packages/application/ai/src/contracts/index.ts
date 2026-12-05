/**
 * Stackra file contract:
 * Purpose: Stand-in barrel: the `./contracts` entry of @stackra/ai (the agent runtime's ports, the run vocabulary,
 *          the records the ports exchange, and the `PageReader` port with its reading, hints and refusals, and the client tool vocabulary: `ClientToolKind`,
 *          `SurfaceKind`, the tool row and table, the surface descriptor, the part, answer and pending call, Tamo's typed chat data parts, and
 *          the assistant kit's neutral names (`AskReply`) and its wire contract: the pinned part list, the envelope
 *          schemas, the four data part schemas, the version 1 page context, the decision requests, the answer
 *          catalogue v1's props schemas and `AssistantConfig` with its narrowing rules (ADR 0538))
 *          until
 *          `stackra gen` writes the entry barrels (STA-339).
 * Boundary: names each re-export and declares nothing. The leaf entry: it imports no other entry of this package
 *           (ADR 0294 decision 15).
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decision 15); the STA-347 stand-in barrel decision; STA-781; ADR 0450 (page reader); ADR 0490 (client tools);
 *                     ADR 0538 (the assistant kit).
 */
export { ANSWER_CATALOGUE } from "#contracts/answer/answer-catalogue.constant";
export { ANSWER_HANDLE_SCHEMA } from "#contracts/answer/answer-handle-schema.constant";
export { ANSWER_LABEL_SCHEMA } from "#contracts/answer/answer-label-schema.constant";
export { ANSWER_REF_SCHEMA } from "#contracts/answer/answer-ref-schema.constant";
export { ASSISTANT_CONFIG_NARROWING } from "#contracts/config/assistant-config-narrowing.constant";
export { ASSISTANT_CONFIG_SCHEMA } from "#contracts/config/assistant-config-schema.constant";
export { ASSISTANT_PUBLIC_CONFIG_SCHEMA } from "#contracts/config/assistant-public-config-schema.constant";
export { ASSISTANT_SERVER_CONFIG_SCHEMA } from "#contracts/config/assistant-server-config-schema.constant";
export { LOCALIZED_WORDS_SCHEMA } from "#contracts/config/localized-words-schema.constant";
export type { AssistantConfigLayer } from "#contracts/config/assistant-config-layer.type";
export type { AssistantConfig } from "#contracts/config/assistant-config.type";
export type { AssistantPublicConfig } from "#contracts/config/assistant-public-config.type";
export type { AssistantServerConfig } from "#contracts/config/assistant-server-config.type";
export { ATTACHMENT_LIMITS } from "#contracts/constants/attachment-limits.constant";
export { ATTACHMENT_MEDIA_TYPES } from "#contracts/constants/attachment-media-types.constant";
export { A2aDirection } from "#contracts/enums/a2a-direction.enum";
export { checkAnswer } from "#contracts/functions/check-answer.function";
export { checkAttachment } from "#contracts/functions/check-attachment.function";
export { checkImagePixels } from "#contracts/functions/check-image-pixels.function";
export { csvSafeCell } from "#contracts/functions/csv-safe-cell.function";
export { csvSafeRows } from "#contracts/functions/csv-safe-rows.function";
export { fitWithin } from "#contracts/functions/fit-within.function";
export { imageSizeOf } from "#contracts/functions/image-size-of.function";
export { isAppPath } from "#contracts/functions/is-app-path.function";
export { isHttpsLink } from "#contracts/functions/is-https-link.function";
export { isStoreKey } from "#contracts/functions/is-store-key.function";
export { isTextFile } from "#contracts/functions/is-text-file.function";
export { readTamoPart } from "#contracts/functions/read-tamo-part.function";
export { servedHeadersOf } from "#contracts/functions/served-headers-of.function";
export { sniffMediaType } from "#contracts/functions/sniff-media-type.function";
export { ClientToolKind } from "#contracts/enums/client-tool-kind.enum";
export { PageReadRefusal } from "#contracts/enums/page-read-refusal.enum";
export { RunApprovalStatus } from "#contracts/enums/run-approval-status.enum";
export { RunStatus } from "#contracts/enums/run-status.enum";
export { SurfaceKind } from "#contracts/enums/surface-kind.enum";
export { TamoChartKind } from "#contracts/enums/tamo-chart-kind.enum";
export { TamoMetricFormat } from "#contracts/enums/tamo-metric-format.enum";
export { TamoPartKind } from "#contracts/enums/tamo-part-kind.enum";
export { ToolCallOutcome } from "#contracts/enums/tool-call-outcome.enum";
export { AgentModels } from "#contracts/ports/agent-models.port";
export { AnswerValidator } from "#contracts/ports/answer-validator.port";
export { AgentQueue } from "#contracts/ports/agent-queue.port";
export { AuditSink } from "#contracts/ports/audit-sink.port";
export { ConversationStore } from "#contracts/ports/conversation-store.port";
export { DataRightsHook } from "#contracts/ports/data-rights-hook.port";
export { DecisionStore } from "#contracts/ports/decision-store.port";
export { FileStore } from "#contracts/ports/file-store.port";
export { HandoffTarget } from "#contracts/ports/handoff-target.port";
export { InstructionSource } from "#contracts/ports/instruction-source.port";
export { OfficeConverter } from "#contracts/ports/office-converter.port";
export { PageReader } from "#contracts/ports/page-reader.port";
export { RunStore } from "#contracts/ports/run-store.port";
export { ThreadStore } from "#contracts/ports/thread-store.port";
export { ToolDispatcher } from "#contracts/ports/tool-dispatcher.port";
export type { AgentTool } from "#contracts/types/agent-tool.type";
export type { AnswerProblem } from "#contracts/types/answer-problem.type";
export type { AskReply } from "#contracts/types/ask-reply.type";
export type { AttachmentCheck } from "#contracts/types/attachment-check.type";
export type { ClientToolAnswer } from "#contracts/types/client-tool-answer.type";
export type { ClientToolPart } from "#contracts/types/client-tool-part.type";
export type { ClientToolPending } from "#contracts/types/client-tool-pending.type";
export type { ClientToolRow } from "#contracts/types/client-tool-row.type";
export type { ClientToolTable } from "#contracts/types/client-tool-table.type";
export type { ConversationRecord } from "#contracts/types/conversation-record.type";
export type { DictationPort } from "#contracts/types/dictation-port.type";
export type { PageReadResult } from "#contracts/types/page-read-result.type";
export type { PageReading } from "#contracts/types/page-reading.type";
export type { ProductHint } from "#contracts/types/product-hint.type";
export type { RecordScope } from "#contracts/types/record-scope.type";
export type { RunApprovalRecord } from "#contracts/types/run-approval-record.type";
export type { RunChange } from "#contracts/types/run-change.type";
export type { RunRecord } from "#contracts/types/run-record.type";
export type { RunStepRecord } from "#contracts/types/run-step-record.type";
export type { SurfaceDescriptor } from "#contracts/types/surface-descriptor.type";
export type { TamoAnswerPart } from "#contracts/types/tamo-answer-part.type";
export type { TamoArtifactPart } from "#contracts/types/tamo-artifact-part.type";
export type { TamoChartCell } from "#contracts/types/tamo-chart-cell.type";
export type { TamoChartPart } from "#contracts/types/tamo-chart-part.type";
export type { TamoChartSeries } from "#contracts/types/tamo-chart-series.type";
export type { TamoDataPartType } from "#contracts/types/tamo-data-part-type.type";
export type { TamoFormPart } from "#contracts/types/tamo-form-part.type";
export type { TamoKpiMetric } from "#contracts/types/tamo-kpi-metric.type";
export type { TamoKpiPart } from "#contracts/types/tamo-kpi-part.type";
export type { TamoPartData } from "#contracts/types/tamo-part-data.type";
export type { TamoQuestionChoice } from "#contracts/types/tamo-question-choice.type";
export type { TamoQuestionPart } from "#contracts/types/tamo-question-part.type";
export type { TamoReportPart } from "#contracts/types/tamo-report-part.type";
export type { TamoReportSection } from "#contracts/types/tamo-report-section.type";
export type { TamoSuggestionsPart } from "#contracts/types/tamo-suggestions-part.type";
export type { TamoTableCell } from "#contracts/types/tamo-table-cell.type";
export type { TamoTableColumn } from "#contracts/types/tamo-table-column.type";
export type { TamoTablePart } from "#contracts/types/tamo-table-part.type";
export type { TamoWidgetRefPart } from "#contracts/types/tamo-widget-ref-part.type";
export type { AssistantAuditEvent } from "#contracts/types/assistant-audit-event.type";
export type { AssistantErasure } from "#contracts/types/assistant-erasure.type";
export type { AssistantSubjectExport } from "#contracts/types/assistant-subject-export.type";
export type { DecisionBinding } from "#contracts/types/decision-binding.type";
export type { HandoffRequest } from "#contracts/types/handoff-request.type";
export type { ThreadEntry } from "#contracts/types/thread-entry.type";
export type { ToolCallContext } from "#contracts/types/tool-call-context.type";
export type { ToolCallRecord } from "#contracts/types/tool-call-record.type";
export type { ToolCallResult } from "#contracts/types/tool-call-result.type";
export type { ToolListing } from "#contracts/types/tool-listing.type";
export { ANSWER_NODE_SCHEMA } from "#contracts/wire/answer-node-schema.constant";
export { AskMode } from "#contracts/wire/ask-mode.enum";
export { ASK_PART_SCHEMA } from "#contracts/wire/ask-part-schema.constant";
export { ASK_REPLY_SCHEMA } from "#contracts/wire/ask-reply-schema.constant";
export { ASSISTANT_CHUNK_FAMILIES } from "#contracts/wire/assistant-chunk-families.constant";
export { ASSISTANT_CHUNK_SCHEMA } from "#contracts/wire/assistant-chunk-schema.constant";
export { ASSISTANT_CLIENT_MESSAGE_SCHEMA } from "#contracts/wire/assistant-client-message-schema.constant";
export { ASSISTANT_FRAME_CHUNKS } from "#contracts/wire/assistant-frame-chunks.constant";
export { AssistantMode } from "#contracts/wire/assistant-mode.enum";
export { assistantPartTypeOf } from "#contracts/wire/assistant-part-type-of.function";
export { AssistantPartType } from "#contracts/wire/assistant-part-type.enum";
export { AssistantRefusal } from "#contracts/wire/assistant-refusal.enum";
export { ASSISTANT_RUN_STATE_SCHEMA } from "#contracts/wire/assistant-run-state-schema.constant";
export { ASSISTANT_SERVER_MESSAGE_SCHEMA } from "#contracts/wire/assistant-server-message-schema.constant";
export { PAGE_CONTEXT_V1_SCHEMA } from "#contracts/page-context/page-context-v1-schema.constant";
export { ASSISTANT_WIRE_LIMITS } from "#contracts/wire/assistant-wire-limits.constant";
export { ATTACHMENT_REF_SCHEMA } from "#contracts/wire/attachment-ref-schema.constant";
export { BLOCKS_PART_SCHEMA } from "#contracts/wire/blocks-part-schema.constant";
export { DecisionChoice } from "#contracts/wire/decision-choice.enum";
export { HISTORY_TURN_SCHEMA } from "#contracts/wire/history-turn-schema.constant";
export { DecisionKind } from "#contracts/wire/decision-kind.enum";
export { DECISION_PREVIEW_SCHEMA } from "#contracts/wire/decision-preview-schema.constant";
export { DECISION_REQUEST_SCHEMA } from "#contracts/wire/decision-request-schema.constant";
export { RUN_EVENT_PART_SCHEMA } from "#contracts/wire/run-event-part-schema.constant";
export { SCOPE_PART_SCHEMA } from "#contracts/wire/scope-part-schema.constant";
export type { AnswerNode } from "#contracts/wire/answer-node.type";
export type { AskPart } from "#contracts/wire/ask-part.type";
export type { AssistantClientMessage } from "#contracts/wire/assistant-client-message.type";
export type { AssistantEnvelope } from "#contracts/wire/assistant-envelope.type";
export type { AssistantRunState } from "#contracts/wire/assistant-run-state.type";
export type { AssistantServerMessage } from "#contracts/wire/assistant-server-message.type";
export type { AttachmentRef } from "#contracts/wire/attachment-ref.type";
export type { BlocksPart } from "#contracts/wire/blocks-part.type";
export type { DecisionAnswer } from "#contracts/wire/decision-answer.type";
export type { HistoryTurn } from "#contracts/wire/history-turn.type";
export type { DecisionPreview } from "#contracts/wire/decision-preview.type";
export type { DecisionRequest } from "#contracts/wire/decision-request.type";
export type { PageContextV1 } from "#contracts/page-context/page-context-v1.type";
export type { RunEventPart } from "#contracts/wire/run-event-part.type";
export type { ScopePart } from "#contracts/wire/scope-part.type";

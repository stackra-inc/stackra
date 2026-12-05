/**
 * Stackra file contract:
 * Purpose: Stand-in barrel: the `./server` entry of @stackra/ai, the assistant kit's server module (ADR 0538 decision
 *          28): `createAssistantServer` over `AgentRuntime` (the socket and SSE envelope, one `seq` per thread, replay
 *          and history, the sign-in ticket, rate and size limits), the envelope encoder and its steps, the in-process
 *          thread hub, and `OfferedToolDispatcherDriver` for offered-only tools, until `stackra gen` writes the entry
 *          barrels (STA-339).
 * Boundary: names each re-export and declares nothing. Light: no `@stackra/database`, `@stackra/model` or
 *           `@stackra/ui` import, and no socket or HTTP library (the host adapts its own).
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decision 15); the STA-347 stand-in barrel decision; ADR 0538 (decision 28).
 */
export { ASSISTANT_SERVER_LIMITS } from "#server/constants/assistant-server-limits.constant";
export { ATTACHMENTS_MARKER } from "#server/constants/attachments-marker.constant";
export { PAGE_CONTEXT_MARKER } from "#server/constants/page-context-marker.constant";
export { PUBLIC_ID_PATTERN } from "#server/constants/public-id-pattern.constant";
export { AssistantDataRightsDriver } from "#server/drivers/assistant-data-rights.driver";
export { OfferedToolDispatcherDriver } from "#server/drivers/offered-tool-dispatcher.driver";
export { askLimitStep } from "#server/functions/ask-limit-step.function";
export { attachmentsLine } from "#server/functions/attachments-line.function";
export { createAssistantServer } from "#server/functions/create-assistant-server.function";
export { bindingHash } from "#server/functions/binding-hash.function";
export { blocksStep } from "#server/functions/blocks-step.function";
export { createDecisionService } from "#server/functions/create-decision-service.function";
export { createRecordHandles } from "#server/functions/create-record-handles.function";
export { createThreadHub } from "#server/functions/create-thread-hub.function";
export { createTicketSigner } from "#server/functions/create-ticket-signer.function";
export { encodeRun } from "#server/functions/encode-run.function";
export { historyOf } from "#server/functions/history-of.function";
export { neutralTurnText } from "#server/functions/neutral-turn-text.function";
export { resolveBlocks } from "#server/functions/resolve-blocks.function";
export { pageContextLine } from "#server/functions/page-context-line.function";
export { planTurn } from "#server/functions/plan-turn.function";
export { scopeOf } from "#server/functions/scope-of.function";
export { scopeStep } from "#server/functions/scope-step.function";
export { speechMinorOf } from "#server/functions/speech-minor-of.function";
export { withoutPageContext } from "#server/functions/without-page-context.function";
export { withoutTurnLines } from "#server/functions/without-turn-lines.function";
export { outputCheckStep } from "#server/functions/output-check-step.function";
export { replyChunks } from "#server/functions/reply-chunks.function";
export type { AssistantCaller } from "#server/types/assistant-caller.type";
export type { AssistantConnection } from "#server/types/assistant-connection.type";
export type { AssistantHandshake } from "#server/types/assistant-handshake.type";
export type { AssistantServer } from "#server/types/assistant-server.type";
export type { AssistantServerOptions } from "#server/types/assistant-server-options.type";
export type { AssistantSocket } from "#server/types/assistant-socket.type";
export type { AssistantSpeechPolicy } from "#server/types/assistant-speech-policy.type";
export type { AttachmentUpload } from "#server/types/attachment-upload.type";
export type { BlocksResolution } from "#server/types/blocks-resolution.type";
export type { BlocksStepOptions } from "#server/types/blocks-step-options.type";
export type { ChunkStep } from "#server/types/chunk-step.type";
export type { DecisionOutcome } from "#server/types/decision-outcome.type";
export type { DecisionPolicy } from "#server/types/decision-policy.type";
export type { DecisionPress } from "#server/types/decision-press.type";
export type { DecisionService } from "#server/types/decision-service.type";
export { OfferedToolsOptions } from "#server/types/offered-tools-options.type";
export type { OutputCheckOptions } from "#server/types/output-check-options.type";
export type { PressSource } from "#server/types/press-source.type";
export type { RecordHandles } from "#server/types/record-handles.type";
export type { RunEncoding } from "#server/types/run-encoding.type";
export type { ThreadHub } from "#server/types/thread-hub.type";
export type { TicketOptions } from "#server/types/ticket-options.type";
export type { TicketSigner } from "#server/types/ticket-signer.type";
export type { TurnPlan } from "#server/types/turn-plan.type";
export type { TurnPlanOptions } from "#server/types/turn-plan-options.type";

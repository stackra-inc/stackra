/**
 * Stackra file contract:
 * Purpose: Stand-in barrel: the `./client` entry of @stackra/ai, the headless assistant (ADR 0538 decision 14): the
 *          client and its state machine (`createAssistantClient`, `reduceAssistantState`, `checkSend`), the transports
 *          (`createSocketTransport` first, `createSseTransport` as the fallback, `createFallbackTransport` joining
 *          them, `createMockTransport` for tests and demos), the `useChat` bridge (`toChatTransport`), the sequence
 *          gate and the backoff, until `stackra gen` writes the entry barrels (STA-339).
 * Boundary: names each re-export and declares nothing. No React and no DOM: it imports only this package's
 *           `./contracts`, `@stackra/contracts`, zod and type imports of `ai`.
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decision 15); the STA-347 stand-in barrel decision; ADR 0538 (decisions 13 to 15).
 */
export { TRANSPORT_TIMING } from "#client/constants/transport-timing.constant";
export { AssistantClientState } from "#client/enums/assistant-client-state.enum";
export { TransportStatus } from "#client/enums/transport-status.enum";
export { checkSend } from "#client/functions/check-send.function";
export { createAssistantClient } from "#client/functions/create-assistant-client.function";
export { createDeviceSpeechDictation } from "#client/functions/create-device-speech-dictation.function";
export { createFallbackTransport } from "#client/functions/create-fallback-transport.function";
export { createMockTransport } from "#client/functions/create-mock-transport.function";
export { createSeqGate } from "#client/functions/create-seq-gate.function";
export { createTransportCore } from "#client/functions/create-transport-core.function";
export { createSocketTransport } from "#client/functions/create-socket-transport.function";
export { createSseTransport } from "#client/functions/create-sse-transport.function";
export { createWebSpeechDictation } from "#client/functions/create-web-speech-dictation.function";
export { exposeTransport } from "#client/functions/expose-transport.function";
export { nextBackoffDelay } from "#client/functions/next-backoff-delay.function";
export { pickDictation } from "#client/functions/pick-dictation.function";
export { prepareAttachment } from "#client/functions/prepare-attachment.function";
export { reduceAssistantState } from "#client/functions/reduce-assistant-state.function";
export { toChatTransport } from "#client/functions/to-chat-transport.function";
export type { AssistantChatTransport } from "#client/types/assistant-chat-transport.type";
export type { AttachmentFile } from "#client/types/attachment-file.type";
export type { AssistantClient } from "#client/types/assistant-client.type";
export type { AssistantClientOptions } from "#client/types/assistant-client-options.type";
export type { AssistantEvent } from "#client/types/assistant-event.type";
export type { AssistantHello } from "#client/types/assistant-hello.type";
export type { AssistantSendInput } from "#client/types/assistant-send-input.type";
export type { AssistantSnapshot } from "#client/types/assistant-snapshot.type";
export type { AssistantTransport } from "#client/types/assistant-transport.type";
export type { Connectivity } from "#client/types/connectivity.type";
export type { DeviceSpeechModule } from "#client/types/device-speech-module.type";
export type { ImageResizer } from "#client/types/image-resizer.type";
export type { MockOutput } from "#client/types/mock-output.type";
export type { MockTransportOptions } from "#client/types/mock-transport-options.type";
export type { MockTransport } from "#client/types/mock-transport.type";
export type { SendCheck } from "#client/types/send-check.type";
export type { SeqGate } from "#client/types/seq-gate.type";
export type { SeqVerdict } from "#client/types/seq-verdict.type";
export type { SocketLike } from "#client/types/socket-like.type";
export type { SocketTransportOptions } from "#client/types/socket-transport-options.type";
export type { SseTransportOptions } from "#client/types/sse-transport-options.type";
export type { TransportCarrier } from "#client/types/transport-carrier.type";
export type { TransportCore } from "#client/types/transport-core.type";
export type { TransportNotice } from "#client/types/transport-notice.type";
export type { WebSpeechEngine } from "#client/types/web-speech-engine.type";

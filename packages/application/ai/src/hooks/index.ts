/**
 * Stackra file contract:
 * Purpose: Stand-in barrel: the `./hooks` entry of @stackra/ai, the assistant kit's React hooks with no DOM, for web
 *          and React Native alike (ADR 0538 decision 14): `AssistantProvider`, `useAssistant` (on AI SDK `useChat`),
 *          `usePageContext`, `useDecisions`, `useAttachments` and the `useVoiceInput` stub, until `stackra gen` writes
 *          the entry barrels (STA-339).
 * Boundary: names each re-export and declares nothing. Imports React, `@ai-sdk/react`, this package's `./client` and
 *           `./contracts`; never the DOM, never `@stackra/ui`.
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decision 15); the STA-347 stand-in barrel decision; ADR 0538 (decisions 14 to 16).
 */
export { AssistantContext } from "#hooks/assistant-provider/assistant-context";
export { AssistantProvider } from "#hooks/assistant-provider/assistant-provider";
export type { AssistantContextValue } from "#hooks/assistant-provider/assistant-context-value.type";
export type { AssistantProviderProps } from "#hooks/assistant-provider/assistant-provider.props";
export { useAssistant } from "#hooks/use-assistant";
export type { UseAssistantResult } from "#hooks/use-assistant-result.type";
export { useAttachments } from "#hooks/use-attachments";
export { useDecisions } from "#hooks/use-decisions";
export { usePageContext } from "#hooks/use-page-context";
export { useVoiceInput } from "#hooks/use-voice-input";

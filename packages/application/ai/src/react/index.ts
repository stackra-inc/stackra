/**
 * Stackra file contract:
 * Purpose: Stand-in barrel: the `./react` entry of @stackra/ai, the AI module UI kit (`ChatSurface` with its Props, part renderers and default renderers, and
 *          ADR 0507's assistant provider, slot hook, settings resolver and offline mock client) until `stackra gen` writes the entry barrels (STA-339).
 * Boundary: names each re-export and declares nothing; the block depends on
 *           @stackra/ui, never the reverse, and never reaches ./node (ADR 0504).
 * Runtime: browser
 * Governing contract: ADR 0504 (module UI kits); ADR 0294 (decision 15); the STA-347 stand-in barrel decision.
 */
export { ChatSurface } from "#react/chat-surface/chat-surface";
export type { ChatSurfaceProps } from "#react/chat-surface/chat-surface.props";
export type { ChatPartRenderers } from "#react/chat-surface/chat-part-renderers.type";
export type { ChatPartOptions } from "#react/chat-surface/chat-part-options.type";
export { defaultChatPartRenderers } from "#react/chat-surface/default-chat-part-renderers.constant";
export { AssistantProvider } from "#react/assistant/assistant-provider";
export type { AssistantProviderProps } from "#react/assistant/assistant-provider.props";
export { useAssistantSlot } from "#react/assistant/use-assistant-slot";
export { createMockAssistantClient } from "#react/assistant/create-mock-assistant-client.function";
export type { MockAssistantClientOptions } from "#react/assistant/mock-assistant-client-options.type";
export { resolveAssistantEnabled } from "#react/assistant/resolve-assistant-enabled.function";
export type { AssistantClient } from "#react/assistant/assistant-client.type";
export type { AssistantRunContext } from "#react/assistant/assistant-run-context.type";
export type { AssistantSetting } from "#react/assistant/assistant-setting.type";
export type { AssistantSettings } from "#react/assistant/assistant-settings.type";

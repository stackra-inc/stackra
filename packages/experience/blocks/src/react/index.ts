/**
 * Stackra file contract:
 * Purpose: Stand-in barrel: the `./assistant` entry of @stackra/blocks, the web assistant widget (ADR 0538 decision
 *          32): `AssistantWidget` and its parts `AssistantLauncher`, `AssistantPanel`, `AssistantThread`,
 *          `AssistantComposer` and `AssistantStatus`, with their props, until `stackra gen` writes the entry barrels
 *          (STA-339).
 * Boundary: names each re-export and declares nothing. Web only: React DOM, `@stackra/ui/react` and the
 *           `@stackra/ai` hooks; the phone widget is the later `./native/assistant` entry (phase 3).
 * Runtime: browser
 * Governing contract: ADR 0294 (decision 15); the STA-347 stand-in barrel decision; ADR 0538 (decision 32).
 */
export { AssistantComposer } from "#react/assistant-composer/assistant-composer";
export type { AssistantComposerProps } from "#react/assistant-composer/assistant-composer.props";
export { AssistantLauncher } from "#react/assistant-launcher/assistant-launcher";
export type { AssistantLauncherProps } from "#react/assistant-launcher/assistant-launcher.props";
export { AssistantPanel } from "#react/assistant-panel/assistant-panel";
export type { AssistantPanelProps } from "#react/assistant-panel/assistant-panel.props";
export { AssistantStatus } from "#react/assistant-status/assistant-status";
export type { AssistantStatusProps } from "#react/assistant-status/assistant-status.props";
export { AssistantThread } from "#react/assistant-thread/assistant-thread";
export type { AssistantThreadProps } from "#react/assistant-thread/assistant-thread.props";
export { AssistantWidget } from "#react/assistant-widget/assistant-widget";
export type { AssistantWidgetProps } from "#react/assistant-widget/assistant-widget.props";
export type { AssistantIdentity } from "#react/hooks/assistant-identity.type";
export type { AssistantStarter } from "#react/hooks/assistant-starter.type";
export { useAssistantIdentity } from "#react/hooks/use-assistant-identity";

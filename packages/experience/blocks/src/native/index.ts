/**
 * Stackra file contract:
 * Purpose: Stand-in barrel: the `./native/assistant` entry of @stackra/blocks, the phone assistant (ADR 0538 decision
 *          32, STA-3327): `AssistantWidget` and its parts `AssistantLauncher`, `AssistantSheet` (the form sheet with
 *          detents), `AssistantThread`, `AssistantComposer`, `AssistantStatus`, `AssistantDecisions` and `AssistantAsk`;
 *          the kit renderers `AnswerBlocks` (catalogue v1 through the native `DocumentRenderer`) and `DecisionCard`;
 *          and the host's verbs (`AssistantHost`, `AssistantHostContext`), until `stackra gen` writes the entry
 *          barrels (STA-339).
 * Boundary: names each re-export and declares nothing. React Native only: `@stackra/ui/native`,
 *           `@stackra/experience/native` and the `@stackra/ai` hooks, never React DOM. The names match the web
 *           `./assistant` entry (ADR 0302 decision 3: one API on web and native).
 * Runtime: react-native
 * Governing contract: ADR 0294 (decision 15); the STA-347 stand-in barrel decision; ADR 0538 (decision 32).
 */
export { ANSWER_BLOCK_COMPONENTS } from "#native/answer-blocks/answer-block-components.constant";
export { AnswerBlocks } from "#native/answer-blocks/answer-blocks";
export type { AnswerBlocksProps } from "#native/answer-blocks/answer-blocks.props";
export { registerAnswerBlocks } from "#native/answer-blocks/register-answer-blocks.function";
export { AssistantAsk } from "#native/assistant-ask/assistant-ask";
export type { AssistantAskProps } from "#native/assistant-ask/assistant-ask.props";
export { AssistantComposer } from "#native/assistant-composer/assistant-composer";
export type { AssistantComposerProps } from "#native/assistant-composer/assistant-composer.props";
export { AssistantDecisions } from "#native/assistant-decisions/assistant-decisions";
export { AssistantLauncher } from "#native/assistant-launcher/assistant-launcher";
export type { AssistantLauncherProps } from "#native/assistant-launcher/assistant-launcher.props";
export { AssistantSheet } from "#native/assistant-sheet/assistant-sheet";
export type { AssistantSheetProps } from "#native/assistant-sheet/assistant-sheet.props";
export { AssistantStatus } from "#native/assistant-status/assistant-status";
export { AssistantParts } from "#native/assistant-thread/assistant-parts";
export type { AssistantPartsProps } from "#native/assistant-thread/assistant-parts.props";
export { AssistantThread } from "#native/assistant-thread/assistant-thread";
export { AssistantWidget } from "#native/assistant-widget/assistant-widget";
export type { AssistantWidgetProps } from "#native/assistant-widget/assistant-widget.props";
export { DecisionCard } from "#native/decision-card/decision-card";
export type { DecisionCardProps } from "#native/decision-card/decision-card.props";
export { useNativeAssistantIdentity } from "#native/hooks/use-native-assistant-identity";
export { useNativeBlocksText } from "#native/hooks/use-native-blocks-text";
export { AssistantHostContext } from "#react/assistant-host/assistant-host-context";
export type { AssistantHost } from "#react/assistant-host/assistant-host.type";

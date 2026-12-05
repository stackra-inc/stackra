/**
 * Stackra file contract:
 * Purpose: `useNativeAssistantIdentity()`, the assistant as the reader sees it on a phone: its name, greeting,
 *          disclosure and this page's starters in the reader's locale, plus the native translator.
 * Boundary: a React hook. Reads the public configuration and the page context from `AssistantContext` and the locale
 *           from `@stackra/i18n`; the words come from `assistantIdentityOf`, which the web hook shares, so web and phone
 *           name the assistant alike.
 * Runtime: react-native
 * Governing contract: ADR 0538 (decisions 3, 31 and 36).
 */
import { AssistantContext } from "@stackra/ai/hooks";
import { useLocale } from "@stackra/i18n/react";
import { useContext } from "react";

import { assistantIdentityOf } from "#core/functions/assistant-identity-of.function";
import type { AssistantStarter } from "#core/types/assistant-starter.type";
import type { BlocksText } from "#core/types/blocks-text.type";
import { useNativeBlocksText } from "#native/hooks/use-native-blocks-text";

/**
 * The assistant's identity in the reader's locale, and the translator.
 *
 * @example
 * const { name, t } = useNativeAssistantIdentity();
 */
export function useNativeAssistantIdentity(): {
  readonly name: string;
  readonly greeting: string | undefined;
  readonly disclosure: string;
  readonly starters: readonly AssistantStarter[];
  readonly locale: string;
  readonly t: BlocksText;
} {
  const t = useNativeBlocksText();
  const { locale } = useLocale();
  const context = useContext(AssistantContext);
  return {
    ...assistantIdentityOf(context?.config, context?.pageContext?.route, locale, t),
    locale,
    t,
  };
}

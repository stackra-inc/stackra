/**
 * Stackra file contract:
 * Purpose: `useAssistantIdentity()`, the assistant as the reader sees it: its name, greeting, disclosure and the
 *          starters of the current page, in the reader's locale, plus the package's translator.
 * Boundary: a React hook. Reads the public configuration and the page context from `AssistantContext` (when there is
 *           no provider, the catalogue's words stand in) and the locale from React Aria's `I18nProvider`, which also
 *           sets the direction. The words come from `assistantIdentityOf`, which the native hook shares, so web and
 *           phone name the assistant alike.
 * Runtime: browser
 * Governing contract: ADR 0538 (decisions 3, 31 and 36); ADR 0490 (decision 5: page context).
 */
import { AssistantContext } from "@stackra/ai/hooks";
import { useContext } from "react";
import { useLocale } from "react-aria-components";

import { assistantIdentityOf } from "#core/functions/assistant-identity-of.function";
import type { AssistantIdentity } from "#react/hooks/assistant-identity.type";
import { useBlocksText } from "#react/hooks/use-blocks-text";

/**
 * The assistant's identity in the reader's locale, and the translator.
 *
 * @example
 * const { name, greeting, starters, t } = useAssistantIdentity();
 */
export function useAssistantIdentity(): AssistantIdentity {
  const t = useBlocksText();
  const { locale } = useLocale();
  const context = useContext(AssistantContext);
  return {
    ...assistantIdentityOf(context?.config, context?.pageContext?.route, locale, t),
    locale,
    t,
  };
}

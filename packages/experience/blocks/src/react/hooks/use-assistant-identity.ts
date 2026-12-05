/**
 * Stackra file contract:
 * Purpose: `useAssistantIdentity()`, the assistant as the reader sees it: its name, greeting, disclosure and the
 *          starters of the current page, in the reader's locale, plus the package's translator.
 * Boundary: a React hook. Reads the public configuration and the page context from `AssistantContext` (when there is
 *           no provider, the catalogue's words stand in) and the locale from React Aria's `I18nProvider`, which also
 *           sets the direction. Starters are filtered by the page's route only: the server's effective configuration
 *           has already narrowed them to the person (ADR 0538 decision 31), so roles are not re-checked here.
 * Runtime: browser
 * Governing contract: ADR 0538 (decisions 3, 31 and 36); ADR 0490 (decision 5: page context).
 */
import { AssistantContext } from "@stackra/ai/hooks";
import { useContext } from "react";
import { useLocale } from "react-aria-components";

import { BLOCKS_KEYS } from "#core/constants/blocks-keys.constant";
import { wordsFor } from "#core/functions/words-for.function";
import type { AssistantIdentity } from "#react/hooks/assistant-identity.type";
import { useBlocksText } from "#react/hooks/use-blocks-text";

/** K: the assistant words. */
const K = BLOCKS_KEYS.blocks.assistant;

/**
 * The assistant's identity in the reader's locale.
 *
 * @example
 * const { name, t } = useAssistantIdentity();
 * <span>{t(K.open, { name })}</span>
 */
export function useAssistantIdentity(): AssistantIdentity {
  const t = useBlocksText();
  const { locale } = useLocale();
  const context = useContext(AssistantContext);
  const identity = context?.config?.identity;
  const fallback = identity?.languages.default;
  const name = wordsFor(identity?.name, locale, fallback) ?? t(K.name);
  const route = context?.pageContext?.route;
  const starters = (identity?.starters ?? [])
    .filter((starter) => starter.route === undefined || starter.route === route)
    .flatMap((starter, index) => {
      const prompt = wordsFor(starter.prompt, locale, fallback);
      return prompt === undefined ? [] : [{ id: String(index), prompt, icon: starter.icon }];
    });
  return {
    name,
    greeting: wordsFor(identity?.greeting, locale, fallback),
    disclosure: wordsFor(identity?.disclosure.label, locale, fallback) ?? t(K.disclaimer, { name }),
    starters,
    locale,
    t,
  };
}

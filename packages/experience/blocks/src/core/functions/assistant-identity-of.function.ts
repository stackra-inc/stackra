/**
 * Stackra file contract:
 * Purpose: `assistantIdentityOf(config, route, locale, t)`, the assistant as the reader sees it: its name, greeting,
 *          disclosure and the starters of the current page, in the reader's locale, with the catalogue's neutral words
 *          standing in where the product wrote none.
 * Boundary: pure; the web `useAssistantIdentity` and the native `useNativeAssistantIdentity` both call it, so the two
 *           runtimes name the assistant the same way. Starters are filtered by the page's route only: the server's
 *           effective configuration has already narrowed them to the person (ADR 0538 decision 31), so roles are not
 *           re-checked here.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 3, 31 and 36); ADR 0490 (decision 5: page context).
 */
import type { AssistantPublicConfig } from "@stackra/ai/contracts";

import { BLOCKS_KEYS } from "#core/constants/blocks-keys.constant";
import { wordsFor } from "#core/functions/words-for.function";
import type { AssistantStarter } from "#core/types/assistant-starter.type";
import type { BlocksText } from "#core/types/blocks-text.type";

/** K: the assistant words. */
const K = BLOCKS_KEYS.blocks.assistant;

/**
 * The assistant's name, greeting, disclosure and this page's starters.
 *
 * @param config - the public configuration, or `undefined` outside a provider.
 * @param route - the page's route, from the page context.
 * @param locale - the reader's locale (`ar-SA`); the language alone and the configured default are tried next.
 * @param t - the package's translator, for the catalogue's words.
 * @returns the identity, every field filled.
 * @example
 * assistantIdentityOf(undefined, undefined, "en", t).name; // "Assistant"
 */
export function assistantIdentityOf(
  config: AssistantPublicConfig | undefined,
  route: string | undefined,
  locale: string,
  t: BlocksText,
): {
  readonly name: string;
  readonly greeting: string | undefined;
  readonly disclosure: string;
  readonly starters: readonly AssistantStarter[];
} {
  const identity = config?.identity;
  const fallback = identity?.languages.default;
  const name = wordsFor(identity?.name, locale, fallback) ?? t(K.name);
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
  };
}

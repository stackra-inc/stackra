/**
 * Stackra file contract:
 * Purpose: `useBlocksText()`, the translator of this package's own words: the active `@stackra/i18n` catalogue's
 *          `blocks` namespace, falling back to the shipped English catalogue.
 * Boundary: a React hook over `@stackra/ui`'s `useCatalogueText`, so a block renders with or without an `I18nProvider`
 *           above it (a demo, a test) and never shows a raw key.
 * Runtime: browser
 * Governing contract: ADR 0080; ADR 0403; ADR 0538 (decision 36).
 */
import { useCatalogueText } from "@stackra/ui/react";

import { BLOCKS_ENGLISH } from "#core/constants/blocks-english.constant";

/**
 * The blocks translator.
 *
 * @example
 * const t = useBlocksText();
 * t(BLOCKS_KEYS.blocks.assistant.status_connecting); // "Connecting…", or the active locale's words
 */
export function useBlocksText(): ReturnType<typeof useCatalogueText> {
  return useCatalogueText(BLOCKS_ENGLISH);
}

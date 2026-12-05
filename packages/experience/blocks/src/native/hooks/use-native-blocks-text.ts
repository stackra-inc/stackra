/**
 * Stackra file contract:
 * Purpose: `useNativeBlocksText()`, the native assistant's translator: the package's own words (`blocks::*`) and the
 *          `ui` words its native parts reuse, in the reader's locale, with English as the fallback.
 * Boundary: a React hook on `@stackra/ui/native`'s `useCatalogueText`; it never imports the web UI, so a phone bundle
 *           carries no DOM code.
 * Runtime: react-native
 * Governing contract: ADR 0080; ADR 0403; ADR 0538 (decisions 3 and 36).
 */
import { useCatalogueText } from "@stackra/ui/native";

import { BLOCKS_ENGLISH } from "#core/constants/blocks-english.constant";
import { NATIVE_PART_ENGLISH } from "#core/constants/native-part-english.constant";
import type { BlocksText } from "#core/types/blocks-text.type";

/** Both catalogues' English, merged once. */
const ENGLISH = Object.freeze({ ...BLOCKS_ENGLISH, ...NATIVE_PART_ENGLISH });

/**
 * The translator for the native assistant.
 *
 * @example
 * const t = useNativeBlocksText();
 * t(BLOCKS_KEYS.blocks.assistant.you); // "You"
 */
export function useNativeBlocksText(): BlocksText {
  return useCatalogueText(ENGLISH as never);
}

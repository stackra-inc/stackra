/**
 * Stackra file contract:
 * Purpose: `useAssistantText()`, the translator of the assistant parts: the product's own word from the nearest
 *          `AssistantIdentityProvider` first, then this package's neutral word (`ui::*`, as `useUiText` answers it).
 * Boundary: internal, in the shared React layer; the web and native assistant parts import it by path. A label the
 *           caller passes always wins over both.
 * Runtime: isomorphic
 * Governing contract: ADR 0004 §1; ADR 0080; ADR 0507 (decision 4, as amended by STA-3880).
 */
import { use } from "react";

import type { CatalogueText } from "#core/types/catalogue-text.type";
import { AssistantIdentityContext } from "#react/hooks/assistant-identity-context";
import { useUiText } from "#react/hooks/use-ui-text";

/**
 * The assistant parts' translator.
 *
 * @example
 * const t = useAssistantText();
 * <Button>{t(ASSISTANT_KEYS.ui.assistant.ask)}</Button> // "Ask AI", or the product's own words
 */
export function useAssistantText(): CatalogueText {
  const ui = useUiText();
  const text = use(AssistantIdentityContext)?.text;
  if (text === undefined) return ui;
  return (key, values) => text(key, values) ?? ui(key, values);
}

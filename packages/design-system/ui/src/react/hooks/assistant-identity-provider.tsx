/**
 * Stackra file contract:
 * Purpose: the `AssistantIdentityProvider`: sets a product's own assistant once, its mark and its words (its name
 *          among them), so every assistant part below draws the product's mark in place of the neutral tile and says
 *          the product's words in place of the neutral ones.
 * Boundary: in the shared React layer, exported from both entries: it holds the identity and draws nothing itself. An
 *           `AssistantMark`'s own `mark` still wins for that one mark, and a part's own `label` for that one word. What
 *           a provider leaves out comes from the provider above it, so an app sets its assistant once at the root and a
 *           screen's `AssistantProvider` (@stackra/ai) keeps it.
 * Runtime: isomorphic
 * Governing contract: ADR 0004 §1 (layer direction); ADR 0507 (decision 4, as amended by STA-3880: Stackra keeps one
 *                     neutral default; a product passes its own name, mark and words).
 */
import { use, useMemo, type ReactElement } from "react";

import { AssistantIdentityContext } from "#react/hooks/assistant-identity-context";
import type { AssistantIdentityProviderProps } from "#react/hooks/assistant-identity-provider.props";

/**
 * Makes the product's own assistant the one every assistant part below shows.
 *
 * @example
 * <AssistantIdentityProvider mark={<ProductTile />} text={(key, values) => productWords(key, values)}>
 *   <App />
 * </AssistantIdentityProvider>
 */
export function AssistantIdentityProvider({
  children,
  mark,
  text,
}: AssistantIdentityProviderProps): ReactElement {
  const above = use(AssistantIdentityContext);
  const aboveMark = above?.mark;
  const aboveText = above?.text;
  const identity = useMemo(
    () => ({ mark: mark ?? aboveMark, text: text ?? aboveText }),
    [mark, text, aboveMark, aboveText],
  );
  return <AssistantIdentityContext value={identity}>{children}</AssistantIdentityContext>;
}

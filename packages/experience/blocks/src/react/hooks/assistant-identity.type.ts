/**
 * Stackra file contract:
 * Purpose: `AssistantIdentity`, what `useAssistantIdentity` returns: the assistant's name, greeting, disclosure and
 *          starters in the reader's locale, the locale itself, and the package's translator.
 * Boundary: a type only. The product words come from the public configuration; the kit's own words from the catalogues.
 * Runtime: browser
 * Governing contract: ADR 0538 (decisions 3, 31 and 36); ADR 0305 (rules 10 and 12: one declaration per file).
 */
import type { AssistantStarter } from "#react/hooks/assistant-starter.type";
import type { useBlocksText } from "#react/hooks/use-blocks-text";

/** The assistant as the reader sees it. */
export interface AssistantIdentity {
  /** The assistant's name: the product's (`identity.name`), else the catalogue's "Assistant". */
  readonly name: string;
  /** The product's greeting, if it wrote one. */
  readonly greeting: string | undefined;
  /** The disclosure under the composer: the product's (`identity.disclosure.label`), else the catalogue's. */
  readonly disclosure: string;
  /** The starters for the current page. */
  readonly starters: readonly AssistantStarter[];
  /** The reader's locale. */
  readonly locale: string;
  /** The package's translator. */
  readonly t: ReturnType<typeof useBlocksText>;
}

/**
 * Stackra file contract:
 * Purpose: `MarkdownSection`, a heading's title and the text under it down to the next heading of its level or higher.
 * Boundary: type only; `sectionsOf` builds it.
 * Runtime: isomorphic
 * Governing contract: STA-1945 (FR-26, FR-28); STA-2941.
 */

/** One Markdown section and its text. */
export type MarkdownSection = {
  /** The heading's text, trimmed. */
  readonly title: string;

  /** The lines under it, its subsections included. */
  readonly text: string;
};

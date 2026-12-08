/**
 * Stackra file contract:
 * Purpose: `SupportConversation`, the conversation the support desk opened for a requirement.
 * Boundary: type only; the progress keeps its id so the checklist row links to it and a second request reuses it.
 * Runtime: isomorphic
 * Governing contract: STA-3735.
 */

/**
 * The id is the desk's.
 *
 * @example
 * const conversation: SupportConversation = { conversationId: "cnv_01…", url: null };
 */
export type SupportConversation = {
  /** The desk's id of the conversation. */
  readonly conversationId: string;
  /** Where the member continues it, when the desk has a page; null otherwise. */
  readonly url: string | null;
};

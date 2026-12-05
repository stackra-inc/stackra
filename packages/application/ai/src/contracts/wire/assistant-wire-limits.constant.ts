/**
 * Stackra file contract:
 * Purpose: `ASSISTANT_WIRE_LIMITS`, the hard bounds of the assistant envelope: the longest message text, the most
 *          attachments, the longest decision note, the most top-level blocks in one `data-blocks` part, and the bounds
 *          of an ask, a scope line and an id.
 * Boundary: data only, frozen. These are protocol bounds that keep a message parseable and cheap to check; they are
 *           not product policy. The effective configuration narrows each one further (`AssistantConfig`: the composer
 *           length, `blocks.limits.perAnswer`, `tools.askUser`), and the server enforces the narrower number.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 11, 22 and 23); the approved kit plan, sections 5, 6 and 8.
 */

/** The envelope's hard bounds. */
export const ASSISTANT_WIRE_LIMITS = Object.freeze({
  /** The longest `send` text: the composer's build-mode length (ask mode is narrower, by configuration). */
  textLength: 20_000,
  /** The most attachments one `send` names. */
  attachments: 10,
  /** The longest decision note (ADR 0538 decision 23). */
  noteLength: 2000,
  /** The largest frame a client parses, in UTF-8 bytes; a larger one is skipped unread. */
  frameBytes: 1_000_000,
  /** The deepest an answer document may nest, the top level being 1. */
  nodeDepth: 8,
  /** The longest text delta one chunk may carry. */
  deltaLength: 200_000,
  /** The longest error text the wire accepts, and the length the client keeps of it for display. */
  errorTextLength: 10_000,
  errorTextShown: 500,
  /** The longest decision preview line the wire accepts, and the length kept for display. */
  previewLineLength: 10_000,
  previewLineShown: 200,
  /** The most decisions one run state carries. */
  decisions: 200,
  /** The most turns one `history` message carries. */
  historyTurns: 500,
  /** The longest a sign-in ticket lives, in seconds; it is single use and bound to one person and one thread. */
  ticketSeconds: 60,
  /** The longest sign-in ticket a `hello` may carry. */
  ticketLength: 2048,
  /** The longest id the wire carries (thread, run, client, ask, token, attachment). */
  idLength: 128,
  /** The most top-level blocks in one `data-blocks` part; `blocks.limits.perAnswer` narrows it (default 6). */
  blocksPerPart: 32,
  /** The longest question an ask may put. */
  askQuestionLength: 300,
  /** The fewest and most options of a single or multiple choice ask. */
  askOptions: { min: 2, max: 6 },
  /** The longest typed reply to an ask. */
  replyTextLength: 2000,
  /** The most lines in each list of a scope line, and the longest line. */
  scopeLines: 6,
  scopeLineLength: 140,
});

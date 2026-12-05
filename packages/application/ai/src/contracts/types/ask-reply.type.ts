/**
 * Stackra file contract:
 * Purpose: `AskReply`, the person's reply to a question the assistant asked (a `data-ask` part): the ask's id and the
 *          picked choice values, the typed text, or a skip.
 * Boundary: a type only. It is the body of the `reply` client message of the assistant envelope (ADR 0538 decision
 *           11), and the envelope's zod schema checks it on the wire. It replaces `TamoAnswerPart`, so that the word
 *           "answer" names only the L2 document kind (ADR 0538 decision 18). A neutral name: no product name.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 11, 18 and 35); ADR 0490 (decision 12, as amended by 0538).
 */

/**
 * The reply to one ask.
 *
 * @example
 * const reply: AskReply = { askId: "ask_1", values: ["north_branch"] };
 * const skipped: AskReply = { askId: "ask_2", skip: true };
 */
export interface AskReply {
  /** The id of the `data-ask` part this replies to. */
  readonly askId: string;

  /** The picked choices' values, in the order picked; absent when the person typed or skipped. */
  readonly values?: readonly string[] | undefined;

  /** The typed reply, for an ask that takes words; absent otherwise. */
  readonly text?: string | undefined;

  /** True when the person chose not to answer; the model sees the skip, never a guess. */
  readonly skip?: boolean | undefined;
}

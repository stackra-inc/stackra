/**
 * Stackra file contract:
 * Purpose: `TamoAnswerPart`, the data of a `data-tamo-answer` part: the person's answer to a question.
 * Boundary: a type only; the data of one AI SDK data part, drawn by the host's renderer, never markup from the
 *           model.
 * Runtime: isomorphic
 *           Deprecated by ADR 0538 decision 18: the reply to a question is now `AskReply`, sent as the envelope's
 *           `reply` message, so that "answer" names only the L2 document kind. This type stays, unchanged, for one
 *           minor, beside the client's read adapter for the old `data-tamo-*` parts (decision 22).
 * Runtime: isomorphic
 * Governing contract: ADR 0507 (Ask Tamo: AI slots in the design system); ADR 0504 (module UI kits); ADR 0538
 *                     (decisions 18 and 22).
 */
/**
 * The answer to a question in a chat turn.
 *
 * @deprecated Use `AskReply` (sent as the assistant envelope's `reply` message); removed one minor after 0.35.0.
 */
export interface TamoAnswerPart {
  /** The id of the question answered. */
  readonly questionId: string;

  /** The answer, keyed by field. */
  readonly values: Readonly<Record<string, unknown>>;
}

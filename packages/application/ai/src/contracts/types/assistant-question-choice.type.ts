/**
 * Stackra file contract:
 * Purpose: `AssistantQuestionChoice`, one choice of a `AssistantQuestionPart`: the value sent back and its label.
 * Boundary: a type only; the data of one AI SDK data part, drawn by the host's renderer, never markup from the
 *           model.
 * Runtime: isomorphic
 * Governing contract: ADR 0507 (Ask AI: AI slots in the design system); ADR 0504 (module UI kits).
 */
/** One choice of a question. */
export interface AssistantQuestionChoice {
  /** The value the answer carries. */
  readonly value: string;

  /** What the person sees. */
  readonly label: string;
}

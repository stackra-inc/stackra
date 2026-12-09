/**
 * Stackra file contract:
 * Purpose: `AssistantQuestionPart`, the data of a `data-assistant-question` part: a question the assistant asks, with optional
 *          choices.
 * Boundary: a type only; the data of one AI SDK data part, drawn by the host's renderer, never markup from the
 *           model.
 * Runtime: isomorphic
 * Governing contract: ADR 0507 (Ask AI: AI slots in the design system); ADR 0504 (module UI kits).
 */
import type { AssistantQuestionChoice } from "#contracts/types/assistant-question-choice.type";

/** A question in a chat turn. */
export interface AssistantQuestionPart {
  /** The question's id; the answer names it. */
  readonly id: string;

  /** What the assistant asks. */
  readonly prompt: string;

  /** The choices; left out, the person answers in words. */
  readonly choices?: readonly AssistantQuestionChoice[] | undefined;

  /** True when more than one choice may be picked. */
  readonly multiple?: boolean | undefined;
}

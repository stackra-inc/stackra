/**
 * Stackra file contract:
 * Purpose: the props every runtime's `AssistantDraftReview` takes: the text before, the assistant's draft after, the shared task state,
 *          and Accept, Edit and Discard.
 * Boundary: types only; Accept hands back the draft (as edited), Discard leaves the field as it was (ADR 0021).
 * Runtime: isomorphic
 * Governing contract: ADR 0507 (Ask AI: AI slots in the design system).
 */
import type { AssistantStatus } from "#contracts/enums/assistant-status.enum";

/** Props shared by the web and native `AssistantDraftReview`. */
export interface AssistantDraftReviewContractProps {
  /** The text as it is now; empty for a first draft. */
  readonly before: string;
  /** The text the assistant drafted, shown beside the text as it is now. */
  readonly after: string;
  /** The task's state: `working` shows the shimmer and Stop, `error` the message and Try again. */
  readonly status?: AssistantStatus | undefined;
  /** Called with the draft, as edited, to put it in the field. */
  readonly onAccept: (text: string) => void;
  /** Called to drop the draft. */
  readonly onDiscard: () => void;
  /** Stops the task while working. */
  readonly onStop?: (() => void) | undefined;
  /** Runs the task again after an error. */
  readonly onRetry?: (() => void) | undefined;
  /** The heading; defaults to "AI draft". */
  readonly title?: string | undefined;
}

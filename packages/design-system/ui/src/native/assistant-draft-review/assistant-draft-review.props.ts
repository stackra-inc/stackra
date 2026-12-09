/**
 * Stackra file contract:
 * Purpose: `AssistantDraftReviewProps`, the props of the native `AssistantDraftReview` in `assistant-draft-review.tsx`.
 * Boundary: types only; the component and the `./native` entry import it from here.
 * Runtime: react-native
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); ADR 0507.
 */
import type { AssistantDraftReviewContractProps } from "#contracts/types/assistant-draft-review-contract-props.type";

/** Props of the native AssistantDraftReview: the shared contract plus a class for its root. */
export type AssistantDraftReviewProps = AssistantDraftReviewContractProps & {
  /** Classes added to the root. */
  readonly className?: string | undefined;
};

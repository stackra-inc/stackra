/**
 * Stackra file contract:
 * Purpose: `AssistantAskBoxProps`, the props of the native `AssistantAskBox` in `assistant-ask-box.tsx`.
 * Boundary: types only; the component and the `./native` entry import it from here.
 * Runtime: react-native
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); ADR 0507.
 */
import type { AssistantAskBoxContractProps } from "#contracts/types/assistant-ask-box-contract-props.type";

/** Props of the native AssistantAskBox: the shared contract plus a class for its root. */
export type AssistantAskBoxProps<TProposal> = AssistantAskBoxContractProps<TProposal> & {
  /** Classes added to the root. */
  readonly className?: string | undefined;
};

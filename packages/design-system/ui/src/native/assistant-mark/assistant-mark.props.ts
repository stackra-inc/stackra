/**
 * Stackra file contract:
 * Purpose: `AssistantMarkProps`, the props of the native `AssistantMark` in `assistant-mark.tsx`.
 * Boundary: types only; the component and the `./native` entry import it from here.
 * Runtime: react-native
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); ADR 0507.
 */
import type { AssistantMarkContractProps } from "#contracts/types/assistant-mark-contract-props.type";

/** Props of the native AssistantMark: the shared contract plus a class for its root. */
export type AssistantMarkProps = AssistantMarkContractProps & {
  /** Classes added to the root. */
  readonly className?: string | undefined;
};

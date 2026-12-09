/**
 * Stackra file contract:
 * Purpose: `AssistantGhostTextProps`, the props of the native `AssistantGhostText` in `assistant-ghost-text.tsx`.
 * Boundary: types only; the component and the `./native` entry import it from here.
 * Runtime: react-native
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); ADR 0507.
 */
import type { AssistantGhostTextContractProps } from "#contracts/types/assistant-ghost-text-contract-props.type";

/** Props of the native AssistantGhostText: the shared contract plus a class for its root. */
export type AssistantGhostTextProps = AssistantGhostTextContractProps & {
  /** Classes added to the root. */
  readonly className?: string | undefined;
};

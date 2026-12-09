/**
 * Stackra file contract:
 * Purpose: `AssistantStatusLineProps`, the props of the native `AssistantStatusLine` in `assistant-status-line.tsx`.
 * Boundary: types only; the component and the `./native` entry import it from here.
 * Runtime: react-native
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); ADR 0507.
 */
import type { AssistantStatusContractProps } from "#contracts/types/assistant-status-contract-props.type";

/** Props of the native AssistantStatusLine: the shared contract plus a class for its root. */
export type AssistantStatusLineProps = AssistantStatusContractProps & {
  /** Classes added to the root. */
  readonly className?: string | undefined;
};

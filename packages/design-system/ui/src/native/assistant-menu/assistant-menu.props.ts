/**
 * Stackra file contract:
 * Purpose: `AssistantMenuProps`, the props of the native `AssistantMenu` in `assistant-menu.tsx`.
 * Boundary: types only; the component and the `./native` entry import it from here.
 * Runtime: react-native
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); ADR 0507.
 */
import type { AssistantMenuContractProps } from "#contracts/types/assistant-menu-contract-props.type";

/** Props of the native AssistantMenu: the shared contract plus a class for its root. */
export type AssistantMenuProps = AssistantMenuContractProps & {
  /** Classes added to the root. */
  readonly className?: string | undefined;
};

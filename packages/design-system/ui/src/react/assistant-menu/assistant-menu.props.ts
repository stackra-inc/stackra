/**
 * Stackra file contract:
 * Purpose: `AssistantMenuProps`, the props of the web `AssistantMenu` in `assistant-menu.tsx`.
 * Boundary: types only; the component and the `./react` entry import it from here.
 * Runtime: browser
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); ADR 0507.
 */
import type { AssistantMenuContractProps } from "#contracts/types/assistant-menu-contract-props.type";

/** Props of the web AssistantMenu: the shared contract plus a class for its root. */
export type AssistantMenuProps = AssistantMenuContractProps & {
  /** Classes added to the root. */
  readonly className?: string | undefined;
  /** Called when the menu opens or closes. */
  readonly onOpenChange?: ((isOpen: boolean) => void) | undefined;
};

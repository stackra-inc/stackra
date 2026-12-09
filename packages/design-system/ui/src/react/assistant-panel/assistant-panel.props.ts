/**
 * Stackra file contract:
 * Purpose: `AssistantPanelProps`, the props of the web `AssistantPanel` in `assistant-panel.tsx`.
 * Boundary: types only; the component and the `./react` entry import it from here.
 * Runtime: browser
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); ADR 0507.
 */
import type { AssistantPanelContractProps } from "#contracts/types/assistant-panel-contract-props.type";

/** Props of the web AssistantPanel: the shared contract plus a class for the drawer's body. */
export type AssistantPanelProps = AssistantPanelContractProps & {
  /** Classes added to the panel's log. */
  readonly className?: string | undefined;
};

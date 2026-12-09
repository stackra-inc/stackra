/**
 * Stackra file contract:
 * Purpose: `AssistantPanelProps`, the props of the native `AssistantPanel` in `assistant-panel.tsx`.
 * Boundary: types only; the component and the `./native` entry import it from here.
 * Runtime: react-native
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); ADR 0507.
 */
import type { AssistantPanelContractProps } from "#contracts/types/assistant-panel-contract-props.type";

/** Props of the native AssistantPanel: the shared contract plus a class for its log. */
export type AssistantPanelProps = AssistantPanelContractProps & {
  /** Classes added to the panel's log. */
  readonly className?: string | undefined;
};

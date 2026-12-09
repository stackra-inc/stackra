/**
 * Stackra file contract:
 * Purpose: `AssistantMarkerProps`, the props of the native `AssistantMarker` in `assistant-marker.tsx`.
 * Boundary: types only; the component and the `./native` entry import it from here.
 * Runtime: react-native
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); ADR 0507.
 */
import type { AssistantMarkerContractProps } from "#contracts/types/assistant-marker-contract-props.type";

/** Props of the native AssistantMarker: the shared contract plus a class for its root. */
export type AssistantMarkerProps = AssistantMarkerContractProps & {
  /** Classes added to the root. */
  readonly className?: string | undefined;
};

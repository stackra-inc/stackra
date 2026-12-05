/**
 * Stackra file contract:
 * Purpose: `NoSourceMarkerProps`, the props of the web `NoSourceMarker` in `no-source-marker.tsx`.
 * Boundary: types only; the component and the `./react` entry import it from here.
 * Runtime: browser
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); ADR 0538 (decision 44).
 */
import type { NoSourceMarkerContractProps } from "#contracts/types/no-source-marker-contract-props.type";

/** Props of the web NoSourceMarker: the shared contract plus a class for its root. */
export type NoSourceMarkerProps = NoSourceMarkerContractProps & {
  /** Classes added to the root. */
  readonly className?: string | undefined;
};

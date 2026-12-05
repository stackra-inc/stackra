/**
 * Stackra file contract:
 * Purpose: `TamoMarkProps`, the props of the web `TamoMark` in `tamo-mark.tsx`.
 * Boundary: types only; the component and the `./react` entry import it from here.
 * Runtime: browser
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); ADR 0507.
 */
import type { TamoMarkContractProps } from "#contracts/types/tamo-mark-contract-props.type";

/**
 * Props of the web TamoMark: the shared contract plus a class for its root.
 *
 * @deprecated Use `AssistantMarkProps`; `TamoMarkProps` stays for one minor (ADR 0538 decision 35).
 */
export type TamoMarkProps = TamoMarkContractProps & {
  /** Classes added to the root. */
  readonly className?: string | undefined;
};

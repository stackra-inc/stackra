/**
 * Stackra file contract:
 * Purpose: `RequirementsChecklistProps`, the props of the native `RequirementsChecklist` in `requirements-checklist.tsx`.
 * Boundary: types only; the component and the `./native` entry import it from here.
 * Runtime: react-native
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); ADR 0302 (decision 3); STA-3735.
 */
import type { RequirementsChecklistContractProps } from "#contracts/types/requirements-checklist-contract-props.type";
import type { CardProps } from "#native/card/card.props";

/** Props of the native RequirementsChecklist: the shared contract plus the house Card's root props; the checklist draws the children. */
export type RequirementsChecklistProps = RequirementsChecklistContractProps &
  Omit<CardProps, keyof RequirementsChecklistContractProps | "children">;

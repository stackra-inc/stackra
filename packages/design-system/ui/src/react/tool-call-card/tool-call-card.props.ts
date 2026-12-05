/**
 * Stackra file contract:
 * Purpose: `ToolCallCardProps`, the props of the web `ToolCallCard` in `tool-call-card.tsx`.
 * Boundary: types only; the component and the `./react` entry import it from here.
 * Runtime: browser
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); ADR 0538 (decision 44).
 */
import type { ToolCallCardContractProps } from "#contracts/types/tool-call-card-contract-props.type";

/** Props of the web ToolCallCard: the shared contract plus a class for its root. */
export type ToolCallCardProps = ToolCallCardContractProps & {
  /** Classes added to the root. */
  readonly className?: string | undefined;
};

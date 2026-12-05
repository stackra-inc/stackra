/**
 * Stackra file contract:
 * Purpose: the props every runtime's `ToolCallCard` takes: the tool call's name, where it stands, its input, its result
 *          and its error, with the details collapsed until opened.
 * Boundary: types only, plain data (JSON-first, STA-3297): the input is label and value pairs, the result and the error
 *           are text the host already shortened. The card runs nothing; a call waiting for a person is an
 *           `ApprovalCard`, not this card (ADR 0021).
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decision 44); ADR 0490 (decision 13); STA-3045.
 */
import type { ToolCallStatus } from "#contracts/enums/tool-call-status.enum";
import type { ApprovalCardField } from "#contracts/types/approval-card-field.type";

/** Props shared by the web and native `ToolCallCard`. */
export interface ToolCallCardContractProps {
  /** The tool's name as people read it, for example "Search orders". */
  readonly title: string;
  /** Where the call stands. */
  readonly status: ToolCallStatus;
  /** The call's input, in order, shown under Details. */
  readonly fields?: readonly ApprovalCardField[] | undefined;
  /** The call's result as text, shown under Details. */
  readonly output?: string | undefined;
  /** What went wrong, for a failed call; shown under the title and under Details. */
  readonly error?: string | undefined;
  /** True while the details are open, for a controlled card; pair it with `onExpandedChange`. */
  readonly isExpanded?: boolean | undefined;
  /** True to start with the details open, for an uncontrolled card. */
  readonly defaultExpanded?: boolean | undefined;
  /** Called with the new state each time the details open or close. */
  readonly onExpandedChange?: ((isExpanded: boolean) => void) | undefined;
}

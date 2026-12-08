/**
 * Stackra file contract:
 * Purpose: the props every runtime's `RequirementStatusChip` takes: the requirement's state, the chip's size, and an
 *          optional word in place of the catalogue's.
 * Boundary: types only; the tone and the icon of each state are `REQUIREMENT_STATUS_LOOK`'s, so the state is never
 *           told by colour alone.
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (decision 3: one API on web and native); STA-3735; WCAG 2.2 SC 1.4.1.
 */
import type { RequirementStatus } from "#contracts/enums/requirement-status.enum";
import type { Size } from "#contracts/enums/size.enum";

/** Props shared by the web and native `RequirementStatusChip`. */
export interface RequirementStatusChipContractProps {
  /** The requirement's state. */
  readonly status: RequirementStatus;
  /** The chip's size. Defaults to `sm`. */
  readonly size?: Size | undefined;
  /** The state's word in place of the catalogue's `ui::requirements.status_<status>`. */
  readonly label?: string | undefined;
}

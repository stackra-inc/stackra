/**
 * Stackra file contract:
 * Purpose: the props every runtime's `RequirementStepsDrawer` takes: the requirement it guides through (open while one
 *          is given), the other requirements of the store (to name what blocks it), the locale, the close handler and
 *          the action callbacks.
 * Boundary: types only; the drawer offers only the actions the requirement's state allows (`requirementActionsOf`)
 *           and the host passed, and shows each pending and failed in the catalogue's words.
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (decision 3); ADR 0520 (one main action per overlay); STA-3735.
 */
import type { RequirementActions } from "#contracts/types/requirement-actions.type";
import type { RequirementItem } from "#contracts/types/requirement-item.type";

/** Props shared by the web drawer and the native sheet. */
export interface RequirementStepsDrawerContractProps extends RequirementActions {
  /** The requirement to guide through; the drawer is open while it is set and closed when it is null. */
  readonly item: RequirementItem | null;
  /** The store's other requirements, so "blocked by" names them by title. Defaults to none: the ids show. */
  readonly items?: readonly RequirementItem[] | undefined;
  /**
   * The locale the requirement's own texts are picked in. Defaults to the `DesignSystemProvider`'s locale, falling
   * back to `en`.
   */
  readonly locale?: string | undefined;
  /** Called when the drawer is dismissed or closed. */
  readonly onClose: () => void;
}

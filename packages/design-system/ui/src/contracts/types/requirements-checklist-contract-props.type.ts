/**
 * Stackra file contract:
 * Purpose: the props every runtime's `RequirementsChecklist` takes: one store's checklist (or none while it loads), the
 *          locale its data texts are picked in, the heading level, and what a press on a requirement does.
 * Boundary: types only; the checklist only draws and reports the press. The store's name and every word of its own
 *           come from the `ui::requirements.*` catalogue keys.
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (decision 3); STA-3735.
 */
import type { HeadingLevel } from "#contracts/enums/heading-level.enum";
import type { RequirementsStoreChecklist } from "#contracts/types/requirements-store-checklist.type";

/** Props shared by the web and native `RequirementsChecklist`. */
export interface RequirementsChecklistContractProps {
  /** The store's checklist; left out while it loads. */
  readonly checklist?: RequirementsStoreChecklist | undefined;
  /** True while the checklist loads: placeholder rows show in place of the items. */
  readonly isLoading?: boolean | undefined;
  /**
   * The locale the requirements' own texts are picked in. Defaults to the `DesignSystemProvider`'s locale, falling back
   * to `en`.
   */
  readonly locale?: string | undefined;
  /** The level of the store's heading, so the page keeps one outline. Defaults to 2. */
  readonly headingLevel?: HeadingLevel | undefined;
  /** Called with a requirement's id when its row is pressed, usually to open its steps drawer. */
  readonly onSelect?: ((id: string) => void) | undefined;
}

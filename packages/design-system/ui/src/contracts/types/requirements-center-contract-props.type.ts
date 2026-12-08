/**
 * Stackra file contract:
 * Purpose: the props every runtime's `RequirementsCenter` takes: the checklists per store, the loading and error
 *          states with a retry, the chosen store (controlled or not), the locale and the action callbacks.
 * Boundary: types only; the centre draws a store switch, the chosen store's `RequirementsChecklist` and the
 *           `RequirementStepsDrawer` of the pressed requirement. It never fetches: the host loads `GET /app/requirements`
 *           and wires the callbacks to the action routes.
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (decision 3); ADR 0545; STA-3735.
 */
import type { HeadingLevel } from "#contracts/enums/heading-level.enum";
import type { RequirementStore } from "#contracts/enums/requirement-store.enum";
import type { RequirementActions } from "#contracts/types/requirement-actions.type";
import type { RequirementsStoreChecklist } from "#contracts/types/requirements-store-checklist.type";

/** Props shared by the web and native `RequirementsCenter`. */
export interface RequirementsCenterContractProps extends RequirementActions {
  /** The checklists, one per store, in the order the stores show. */
  readonly checklists: readonly RequirementsStoreChecklist[];
  /** True while the checklists load. */
  readonly isLoading?: boolean | undefined;
  /** True when the checklists could not load: the error state shows, with `onRetry` as its button. */
  readonly isError?: boolean | undefined;
  /** Called by the error state's retry button. */
  readonly onRetry?: (() => void) | undefined;
  /** The chosen store, for a controlled switch; pair it with `onStoreChange`. */
  readonly store?: RequirementStore | undefined;
  /** The store chosen at the start, for an uncontrolled switch. Defaults to the first checklist's. */
  readonly defaultStore?: RequirementStore | undefined;
  /** Called with the store each time the choice changes. */
  readonly onStoreChange?: ((store: RequirementStore) => void) | undefined;
  /** The locale the requirements' own texts are picked in. Defaults to the provider's locale, falling back to `en`. */
  readonly locale?: string | undefined;
  /** The level of the store headings and the state headings, under the page's `h1`. Defaults to 2. */
  readonly headingLevel?: HeadingLevel | undefined;
}

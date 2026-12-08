/**
 * Stackra file contract:
 * Purpose: `RequirementsCenterPageProps`, the props of the console's Requirements Center page: the client it calls and
 *          the locale its catalogue texts are shown in.
 * Boundary: props only; `register` passes a client bound to the shell's API base and session.
 * Runtime: browser
 * Governing contract: STA-3735.
 */
import type { RequirementsApi } from "#console/types/requirements-api.type";

/**
 * What the page needs.
 *
 * @example
 * <RequirementsCenterPage api={requirementsApiOf({ base, token })} locale="ar" />
 */
export interface RequirementsCenterPageProps {
  /** The Requirements Center's endpoints. */
  readonly api: RequirementsApi;
  /** The locale of the requirements' own texts; the provider's when absent. */
  readonly locale?: string | undefined;
}

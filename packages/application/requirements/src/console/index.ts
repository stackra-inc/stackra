/**
 * Stackra file contract:
 * Purpose: Stand-in barrel: the `./console` entry of @stackra/requirements (the `register` the console's surface bundle
 *          calls, the Requirements Center page and its HTTP client) until `stackra gen` writes the entry barrels
 *          (STA-339).
 * Boundary: names each re-export and declares nothing; browser only, never imported by `./node`.
 * Runtime: browser
 * Governing contract: ADR 0294 (decision 15); ADR 0515; STA-3735.
 */
export { REQUIREMENTS_NAV_LABELS } from "#console/constants/requirements-nav-labels.constant";
export { requirementsApiOf } from "#console/functions/requirements-api-of.function";
export { register } from "#console/register.function";
export { RequirementsCenterPage } from "#console/requirements-center-page/requirements-center-page";
export type { RequirementsCenterPageProps } from "#console/requirements-center-page/requirements-center-page.props";
export type { RequirementsApi } from "#console/types/requirements-api.type";
export type { RequirementsShell } from "#console/types/requirements-shell.type";

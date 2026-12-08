/**
 * Stackra file contract:
 * Purpose: `register(shell)`, the Requirements Center's `./console` entry: it adds the `/requirements` page and its
 *          navigation link to the console line. A product turns it on by listing `@stackra/requirements` in its root
 *          runway's `surfaces.console.packages`; gen's surface bundle imports this entry and calls it.
 * Boundary: registration only. The page calls the API at the startup record's `api` (the page's origin when absent)
 *           with the session's bearer token; the link's label is in the page's default locale, falling back to
 *           English.
 * Runtime: browser
 * Governing contract: ADR 0436 (amendment of 2026-12-04); ADR 0515; the console line's README ("A bundle module");
 *                     STA-3735.
 */
import { createElement } from "react";

import { REQUIREMENTS_NAV_LABELS } from "#console/constants/requirements-nav-labels.constant";
import { requirementsApiOf } from "#console/functions/requirements-api-of.function";
import { RequirementsCenterPage } from "#console/requirements-center-page/requirements-center-page";
import type { RequirementsShell } from "#console/types/requirements-shell.type";

/**
 * Called once by the surface bundle.
 *
 * @example
 * // root runway.yaml: surfaces.console.packages: ["@stackra/requirements"]
 * register(shell); // adds /requirements and its link
 */
export function register(shell: RequirementsShell): void {
  const locale = shell.record?.locales?.default ?? "en";
  const language = locale.split("-")[0] ?? locale;
  const api = requirementsApiOf({ base: shell.record?.api, token: shell.session?.token });
  shell.route({
    path: "requirements",
    element: createElement(RequirementsCenterPage, { api, locale }),
  });
  shell.nav({
    label:
      REQUIREMENTS_NAV_LABELS[locale] ??
      REQUIREMENTS_NAV_LABELS[language] ??
      REQUIREMENTS_NAV_LABELS["en"] ??
      "",
    path: "/requirements",
  });
}

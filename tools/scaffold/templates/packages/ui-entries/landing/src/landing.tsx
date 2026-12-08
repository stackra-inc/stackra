/**
 * Stackra file contract:
 * Purpose: the `./landing` entry of {{PACKAGE}}: `register(site)`, which the landing line calls once when it
 *          loads this package (the app's root runway lists it in `surfaces.landing.packages`). It adds the example
 *          section to the home page and a header link to it, labelled in the page's language.
 * Boundary: registers only; the section draws itself. A hand-written entry the package.json export names, so no
 *           barrel re-exports it (STA-339).
 * Runtime: browser
 * Governing contract: ADR 0436 (decisions 2 and 4, amendment of 2026-12-08); ADR 0440 (decision 4).
 */
import { {{CAMEL}}MessagesFor } from "#core/functions/{{NAME}}-messages-for.function";
import type { LandingSite } from "#core/types/landing-site.type";
import { {{PASCAL}}LandingSection } from "#react/{{NAME}}-landing-section/{{NAME}}-landing-section";

/**
 * Registers the home page section and its link.
 *
 * @example
 * register(site); // the landing line calls it
 */
export default function register(site: LandingSite): void {
  const messages = {{CAMEL}}MessagesFor(site.record.locales.default);
  site.section({ key: "{{NAME}}:intro", order: 100, element: <{{PASCAL}}LandingSection /> });
  site.nav({ label: messages.title, href: "/#{{NAME}}" });
}

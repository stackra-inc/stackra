/**
 * Stackra file contract:
 * Purpose: `REQUIREMENTS_NAV_LABELS`, the console navigation label of the Requirements Center in each locale this
 *          package keeps, read from its own lang catalogues (`nav.requirements`), so the words have one home.
 * Boundary: data only; JSON module imports of `assets/lang/<locale>/requirements.json`.
 * Runtime: browser
 * Governing contract: ADR 0305 (rule 1: lang catalogues); STA-3735.
 */
import ar from "../../../assets/lang/ar/requirements.json" with { type: "json" };
import de from "../../../assets/lang/de/requirements.json" with { type: "json" };
import en from "../../../assets/lang/en/requirements.json" with { type: "json" };
import es from "../../../assets/lang/es/requirements.json" with { type: "json" };
import fr from "../../../assets/lang/fr/requirements.json" with { type: "json" };
import it from "../../../assets/lang/it/requirements.json" with { type: "json" };
import nl from "../../../assets/lang/nl/requirements.json" with { type: "json" };

/** Locale to the navigation label. */
export const REQUIREMENTS_NAV_LABELS: Readonly<Record<string, string>> = Object.freeze({
  ar: ar.nav.requirements,
  de: de.nav.requirements,
  en: en.nav.requirements,
  es: es.nav.requirements,
  fr: fr.nav.requirements,
  it: it.nav.requirements,
  nl: nl.nav.requirements,
});

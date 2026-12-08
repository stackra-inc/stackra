/**
 * Stackra file contract:
 * Purpose: `LocalizedText`, a text written per locale by the server or the data (a requirement's title, a step's
 *          body), keyed by BCP 47 locale or language (`en`, `ar`, `fr`), always with `en` and `ar`.
 * Boundary: types only; `localizedTextOf` in `#core/functions` picks the active locale's text, falling back to its
 *           language, then to `en`. The component's own words never come in this shape: they are catalogue keys.
 * Runtime: isomorphic
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); ADR 0403 (seven languages); STA-3735.
 */

/**
 * A text per locale, always with `en` and `ar`.
 *
 * @example
 * const title: LocalizedText = { en: "D-U-N-S number", ar: "رقم D-U-N-S" };
 */
export type LocalizedText = Readonly<Record<string, string>>;

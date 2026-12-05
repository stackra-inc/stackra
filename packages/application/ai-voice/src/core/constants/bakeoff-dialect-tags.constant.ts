/**
 * Stackra file contract:
 * Purpose: `BAKEOFF_DIALECT_TAGS`, the BCP 47 tag the bake-off asks each recogniser for, per dialect: Gulf as Saudi
 *          Arabic, Egyptian, Levantine as Jordanian, Modern Standard Arabic and mixed speech as plain Arabic.
 * Boundary: a constant; a product that serves another country edits it, the harness reads it.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decision 5); ADR 0305 (rules 10 and 12); STA-3330.
 */
import type { BakeoffDialect } from "#core/types/bakeoff-dialect.type";

/** The recogniser language per dialect. */
export const BAKEOFF_DIALECT_TAGS: Readonly<Record<BakeoffDialect, string>> = Object.freeze({
  gulf: "ar-SA",
  egyptian: "ar-EG",
  levantine: "ar-JO",
  msa: "ar",
  mixed: "ar",
});

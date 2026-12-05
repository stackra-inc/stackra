/**
 * Stackra file contract:
 * Purpose: `BakeoffDialect`, the Arabic varieties the speech bake-off scores: Gulf, Egyptian, Levantine, Modern
 *          Standard Arabic and mixed speech (Arabic with English words in it).
 * Boundary: a type only; `BAKEOFF_DIALECT_TAGS` gives each its BCP 47 tag for the recogniser.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decision 5: the Arabic bake-off); ADR 0305 (rules 10 and 12); STA-3330.
 */

/** One Arabic variety of the bake-off. */
export type BakeoffDialect = "gulf" | "egyptian" | "levantine" | "msa" | "mixed";

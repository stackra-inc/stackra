/**
 * Stackra file contract:
 * Purpose: `BLOCKS_ENGLISH`, this package's English catalogue (`assets/lang/en/blocks.json`) as the `blocks` namespace,
 *          the messages `useBlocksText` formats from when no `I18nProvider` is above a block or the provider's
 *          catalogues hold no `blocks` namespace.
 * Boundary: internal; read from the shipped catalogue file itself, so the English words live once, in the catalogue.
 * Runtime: isomorphic
 * Governing contract: ADR 0080; ADR 0403 (seven languages, English the source catalogue).
 */
import english from "../../../assets/lang/en/blocks.json";

/** The English `blocks` catalogue, keyed by its namespace. */
export const BLOCKS_ENGLISH = Object.freeze({ blocks: english });

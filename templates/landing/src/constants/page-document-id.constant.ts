/**
 * Stackra file contract:
 * Purpose: `PAGE_DOCUMENT_ID`, the id of the `<script type="application/json">` element a page's published experience
 *          document is written under, by an edge or by the dev server (`shellDev`, from the descriptor's `document`).
 * Boundary: data only; `readPageDocument` reads it.
 * Runtime: browser
 * Governing contract: ADR 0440 (decision 3); ADR 0437 (decision 2.6).
 */

/** The page document's element id. */
export const PAGE_DOCUMENT_ID = "stackra-document";

/**
 * Stackra file contract:
 * Purpose: `DOCX_LIMITS`, the default ceilings `docxText` holds an uploaded DOCX to: the archive's size, its entry
 *          count and the size of the one entry it inflates (`word/document.xml`), so a zip bomb is refused before it
 *          is inflated (STA-3979, F7 of the 2026-12-09 security audit).
 * Boundary: numbers only. `maxBytes` is the OCR service's and clamd's own ceiling (25 MiB), `maxEntries` is far above
 *           any Word file (a real one holds a few dozen parts), and `maxBodyBytes` (32 MiB of XML) is several times the
 *           body of a thousand-page contract. The sizes are read from the archive's central directory before any
 *           inflation, and the inflate buffer is the declared size, so a header that lies low only truncates the text.
 *           A caller with a different ceiling passes its own `DocxLimits` to `docxText`.
 * Runtime: node
 * Governing contract: ADR 0234; R3-SO-13 (DOCX extraction in region); STA-3979.
 */
import type { DocxLimits } from "#node/types/docx-limits.type";

/** The default ceilings of `docxText`. */
export const DOCX_LIMITS: DocxLimits = Object.freeze({
  maxBytes: 26_214_400,
  maxEntries: 5000,
  maxBodyBytes: 33_554_432,
});

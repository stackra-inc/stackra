/**
 * Stackra file contract:
 * Purpose: `DocxLimits`, the ceilings `docxText` holds a DOCX archive to before it inflates anything.
 * Boundary: a type only; the defaults are `DOCX_LIMITS`.
 * Runtime: node
 * Governing contract: ADR 0234; STA-3979 (F7 of the 2026-12-09 security audit).
 */

/** The ceilings of one DOCX read. */
export interface DocxLimits {
  /** The most bytes the whole archive may hold. */
  readonly maxBytes: number;

  /** The most entries (parts) the archive may list. */
  readonly maxEntries: number;

  /** The most bytes `word/document.xml` may be once inflated, as its header declares. */
  readonly maxBodyBytes: number;
}

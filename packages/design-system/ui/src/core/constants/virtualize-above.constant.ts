/**
 * Stackra file contract:
 * Purpose: `VIRTUALIZE_ABOVE`, how many rows a data table draws in full: above 50 drawn rows it draws only the rows in
 *          view (virtual scrolling) unless the app says otherwise with `isVirtualized`.
 * Boundary: data only; the web `DataTable` reads it.
 * Runtime: isomorphic
 * Governing contract: STA-3146 (owner plan "Tanel UI: components and patterns", S5, 2026-12-08: a list over 50 rows
 *          is virtualised).
 */

/** The most rows a data table draws in full by itself. */
export const VIRTUALIZE_ABOVE = 50;

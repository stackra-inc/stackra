/**
 * Stackra file contract:
 * Purpose: `AssistantTableCell`, one value of a `AssistantTablePart` row: text, a number, a yes or no, or nothing.
 * Boundary: a type only; the data of one AI SDK data part, drawn by the host's renderer, never markup from the
 *           model.
 * Runtime: isomorphic
 * Governing contract: ADR 0507 (Ask AI: AI slots in the design system); ADR 0504 (module UI kits).
 */
/** One value of a table row. */
export type AssistantTableCell = string | number | boolean | null;

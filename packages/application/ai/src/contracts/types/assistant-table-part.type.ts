/**
 * Stackra file contract:
 * Purpose: `AssistantTablePart`, the data of a `data-assistant-table` part: columns, rows keyed by column id, and the
 *          query key it came from.
 * Boundary: a type only; the data of one AI SDK data part, drawn by the host's renderer, never markup from the
 *           model.
 * Runtime: isomorphic
 * Governing contract: ADR 0507 (Ask AI: AI slots in the design system); ADR 0504 (module UI kits).
 */
import type { AssistantTableCell } from "#contracts/types/assistant-table-cell.type";
import type { AssistantTableColumn } from "#contracts/types/assistant-table-column.type";

/** A table in a chat turn. */
export interface AssistantTablePart {
  /** The columns, in order. */
  readonly columns: readonly AssistantTableColumn[];

  /** The rows, each keyed by column id. */
  readonly rows: readonly Readonly<Record<string, AssistantTableCell>>[];

  /** The key of the query that produced the rows, so the host can open the full list. */
  readonly sourceKey?: string | undefined;
}

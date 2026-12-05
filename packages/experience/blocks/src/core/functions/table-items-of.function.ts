/**
 * Stackra file contract:
 * Purpose: `tableItemsOf(block)`, an `answer.table` block as the table parts take it: the columns (the first is the row
 *          header, numbers and money aligned to the end) and one item per row, its cells kept apart from its id.
 * Boundary: pure; the web and native `AnswerTable` both call it. A row's id is its place (`row-0`), so a column keyed
 *           `id`, or two equal cells, never collides with the collection key; each cell is resolved text.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decision 21: the `answer.table` block).
 */
import { refText } from "#core/functions/ref-text.function";
import type { AnswerBlockProps } from "#core/types/answer-block-props.type";

/**
 * The table columns and items of an answer table.
 *
 * @param block - the block's checked props.
 * @returns the columns and the items.
 * @example
 * tableItemsOf({ columns: [{ key: "id", label: "Id" }], rows: [["1042"]] }).items; // [{ id: "row-0", cells: { id: "1042" } }]
 */
export function tableItemsOf({ columns, rows }: AnswerBlockProps<"answer.table">): {
  readonly columns: readonly {
    readonly id: string;
    readonly label: string;
    readonly isRowHeader: boolean;
    readonly align: "start" | "end";
  }[];
  readonly items: readonly {
    readonly id: string;
    readonly cells: Readonly<Record<string, string>>;
  }[];
} {
  return {
    columns: columns.map((column, at) => ({
      id: column.key,
      label: column.label,
      isRowHeader: at === 0,
      align: column.kind === "number" || column.kind === "money" ? "end" : "start",
    })),
    items: rows.map((row, index) => ({
      id: `row-${index}`,
      cells: Object.fromEntries(columns.map((column, at) => [column.key, refText(row[at])])),
    })),
  };
}

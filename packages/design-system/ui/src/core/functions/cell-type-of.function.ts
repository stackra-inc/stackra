/**
 * Stackra file contract:
 * Purpose: the value kind a table cell is marked with (`data-type`): the column's `type` when it names one of the
 *          data family's kinds, and `text` for a column that sets none or an unknown one.
 * Boundary: pure; reads `type` structurally, because a `Table` is typed with `TableColumn` while a `DataTable` hands it
 *           `CollectionColumn`s, which carry it. Internal, not in the `.` barrel (the web `Table` and `DataTable` import
 *           it by path).
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (decision 3); ADR 0505 (one data family); ADR 0537 (the hooks the line look selects);
 *          STA-3193.
 */
import { RuleFieldType } from "#contracts/enums/rule-field-type.enum";
import type { TableColumn } from "#contracts/types/table-column.type";

/**
 * Reads one column's cell kind.
 * @param column - the column; a `CollectionColumn` carries a `type`, a plain `TableColumn` does not
 * @returns `text`, `number`, `choice`, `date` or `boolean`; `text` when the column sets none
 */
export function cellTypeOf(column: TableColumn & { readonly type?: unknown }): RuleFieldType {
  const kinds: readonly unknown[] = RuleFieldType;
  return kinds.includes(column.type) ? (column.type as RuleFieldType) : "text";
}

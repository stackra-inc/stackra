/**
 * Stackra file contract:
 * Purpose: `createRecordHandles()`, a thread's table of record handles: ids get `r1`, `r2` … in the order the server
 *          first meets them, at most 9,999 (the handle schema's bound), and map back only through this table.
 * Boundary: pure, in memory, one table per thread; handles are never reused within a thread.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 21 and 22); `ANSWER_HANDLE_SCHEMA`.
 */
import type { RecordHandles } from "#server/types/record-handles.type";

/** The most handles one thread gives (`r1` to `r9999`). */
const MAX_HANDLES = 9999;

/**
 * An empty handle table.
 *
 * @example
 * const handles = createRecordHandles();
 * handles.handleFor("ord_7x9k2m4p"); // "r1"
 */
export function createRecordHandles(): RecordHandles {
  const byId = new Map<string, string>();
  const byHandle = new Map<string, string>();
  return {
    handleFor(id) {
      const known = byId.get(id);
      if (known !== undefined) return known;
      if (byId.size >= MAX_HANDLES) return undefined;
      const handle = `r${byId.size + 1}`;
      byId.set(id, handle);
      byHandle.set(handle, id);
      return handle;
    },
    idOf: (handle) => byHandle.get(handle),
  };
}

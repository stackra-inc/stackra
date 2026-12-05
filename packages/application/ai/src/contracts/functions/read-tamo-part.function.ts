/**
 * Stackra file contract:
 * Purpose: `readTamoPart(chunk)`, the read adapter for the old `data-tamo-<kind>` parts (ADR 0538 decision 22): the
 *          Tamo kind and its data, typed by `TamoPartData`, for a host whose renderers still draw them; `undefined` for
 *          any other chunk.
 * Boundary: pure; reads only. Kept for one minor after 0.35.0, then removed with `TamoPartKind` and the parts
 *           themselves; new answers travel as one `data-blocks` part. The envelope schema already checked the data is
 *           a JSON object; the host's renderer checks its own fields.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 18 and 22); ADR 0507.
 */
import { Enum } from "@stackra/contracts";

import { TamoPartKind } from "#contracts/enums/tamo-part-kind.enum";
import type { TamoPartData } from "#contracts/types/tamo-part-data.type";

/** The kinds, for a constant-time check. */
const KINDS: ReadonlySet<string> = new Set(Enum.values(TamoPartKind));

/**
 * The Tamo part in `chunk`, or `undefined`.
 *
 * @deprecated Read adapter for one minor; draw answers from `data-blocks` parts instead.
 * @example
 * const old = readTamoPart(chunk);
 * if (old?.kind === "table") drawTable(old.data);
 */
export function readTamoPart(chunk: {
  readonly type: string;
  readonly data?: unknown;
}):
  | { [K in TamoPartKind]: { readonly kind: K; readonly data: TamoPartData[K] } }[TamoPartKind]
  | undefined {
  const kind = chunk.type.startsWith("data-tamo-") ? chunk.type.slice("data-tamo-".length) : "";
  if (!KINDS.has(kind) || typeof chunk.data !== "object" || chunk.data === null) return undefined;
  return { kind, data: chunk.data } as never;
}

/**
 * Stackra file contract:
 * Purpose: `ViewerStackContractProps`, the props every runtime's `ViewerStack` takes: the other people on a record
 *          now, how many avatars show before a "+N" count stands for the rest, the avatars' size, and the stack's
 *          accessible name.
 * Boundary: types only; the app keeps the list (its presence service) and leaves the person viewing out of it.
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (decision 3: one API on web and native); STA-3799 (the viewer stack).
 */
import type { Size } from "#contracts/enums/size.enum";
import type { RecordViewer } from "#contracts/types/record-viewer.type";

/** Props shared by the web and native `ViewerStack`. */
export interface ViewerStackContractProps {
  /** The other people on this record now, the first on the inline-start side. Empty, the stack draws nothing. */
  readonly viewers: readonly RecordViewer[];
  /** How many avatars show before a "+N" count stands for the rest ("and 3 more"). Defaults to 3. */
  readonly max?: number | undefined;
  /** The avatars' size. Defaults to `sm`. */
  readonly size?: Size | undefined;
  /** The avatars' accessible name. Defaults to the catalogue's "Also viewing". */
  readonly label?: string | undefined;
}

/**
 * Stackra file contract:
 * Purpose: one host of tabs: a place a tab can live in, such as a workbench, a side panel or a dock, named by its key
 *          and the words a tab's "Move to" menu shows for it.
 * Boundary: types only. Which tabs a host holds is the app's state; the host itself is only its identity.
 * Runtime: isomorphic
 * Governing contract: ADR 0302 (decision 3); STA-3811.
 */

/** A place tabs can live in. */
export interface TabHost {
  /** The key a strip names its host by (`EditorTabs`' `host`), and a `TabMove` reports. */
  readonly id: string;
  /** Its name in a tab's "Move to" menu, for example "Right panel". */
  readonly label: string;
}

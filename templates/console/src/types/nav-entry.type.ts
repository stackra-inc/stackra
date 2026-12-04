/**
 * Stackra file contract:
 * Purpose: `NavEntry`, one link of the console's navigation as a bundle registers it: the label, the path under the
 *          shell, and the optional group and order a resource's `navigation` options give it.
 * Boundary: type only; gen's surface bundle registers one per resource list page, `ShellNav` draws them.
 * Runtime: browser
 * Governing contract: ADR 0436 (amendment of 2026-12-04, decision 3: navigation drawn from the registered resources);
 *                     ADR 0164.
 */

/** One navigation link. */
export type NavEntry = {
  /** The text of the link, already in the page's language. */
  readonly label: string;
  /** The path under the shell, `/notes/notes`. */
  readonly path: string;
  /** The group the link sits in; ungrouped links come first. */
  readonly group?: string | undefined;
  /** The order inside its group; lower first, then by label. */
  readonly order?: number | undefined;
};

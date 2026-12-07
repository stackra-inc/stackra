/**
 * Stackra file contract:
 * Purpose: `CatalogEntriesResult`, what `addCatalogEntries` did to a workspace's `pnpm-workspace.yaml`: the new text,
 *          the entries it added and the ones it could not add for want of a version.
 * Boundary: type only; `addCatalogEntries` builds it, `ensureWorkspaceCatalogs` writes its text and its callers print
 *           the two lists.
 * Runtime: node
 * Governing contract: ADR 0500 (decision 4); STA-3462; STA-3472.
 */

/** The outcome of adding the missing catalog entries. */
export type CatalogEntriesResult = {
  /** The file's text: the source unchanged when nothing was added. */
  readonly content: string;

  /** Each added entry as `<name>@<version> (catalog <catalog>)`, in the order the dependencies listed them. */
  readonly added: readonly string[];

  /** Each `<name> (<specifier>)` the workspace lacks and no table holds a version for. */
  readonly unknown: readonly string[];
};

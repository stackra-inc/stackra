/**
 * Stackra file contract:
 * Purpose: `GeneratorMember`, the service member a generator writes into, once resolved and checked: its folder name,
 *          its root (a real directory inside the repository, never a link), its path from the repository root, the
 *          dependencies and import aliases its `package.json` declares, its runtime dependencies alone, and that file's text.
 * Boundary: type only.
 * Runtime: node
 * Governing contract: STA-3294 question 7 (write only inside the named member of the current repository).
 */

/** A resolved service member. */
export type GeneratorMember = {
  /** The folder name under `services/` (`example`). */
  readonly key: string;

  /** The member's absolute root, its real path. */
  readonly root: string;

  /** The member's path from the repository root, `/`-separated (`services/example`). */
  readonly path: string;

  /** Every package its `package.json` names in `dependencies` or `devDependencies`. */
  readonly dependencies: ReadonlySet<string>;

  /** The keys of its `package.json` `imports` (`#modules/*`). */
  readonly aliases: ReadonlySet<string>;

  /** The packages its `package.json` names in `dependencies` only, what the running service can import. */
  readonly runtimeDependencies: ReadonlySet<string>;

  /** The text of its `package.json`, as read. */
  readonly manifest: string;
};

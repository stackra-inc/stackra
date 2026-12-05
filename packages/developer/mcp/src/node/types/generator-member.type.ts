/**
 * Stackra file contract:
 * Purpose: `GeneratorMember`, the service member a generator writes into, once resolved and checked: its folder name,
 *          its root (a real directory inside the repository, never a link), its path from the repository root, the
 *          dependencies and import aliases its `package.json` declares, that file's text and its `@stackra/*` spec.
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

  /** The text of its `package.json`, as read. */
  readonly manifest: string;

  /**
   * The version spec its `package.json` gives its `@stackra/*` packages (`catalog:stackra` in an app, `workspace:*` in
   * the framework repository), the spec a package the generator adds takes; `catalog:stackra` when it names none.
   */
  readonly stackraSpec: string;
};

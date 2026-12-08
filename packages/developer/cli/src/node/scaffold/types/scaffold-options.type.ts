/**
 * Stackra file contract:
 * Purpose: `ScaffoldOptions`, the input of `scaffold`: the kind and name, the target repo, and the flags of
 *          `stackra new` for the template kinds (`--scope` since STA-3470, `--targets` since STA-3664).
 * Boundary: type only.
 * Runtime: node
 * Governing contract: ADR 0126 (member shapes and scaffold templates); ADR 0294; ADR 0453 (decision 11); ADR 0249
 *                     (decision 1: `--targets`).
 */

/** What `scaffold` renders. */
export type ScaffoldOptions = {
  /** One of `SCAFFOLD_KINDS`. */
  readonly kind: string;

  /** The kebab-case member name. */
  readonly name: string;

  /** The target repo root; `home` by default. */
  readonly root?: string | undefined;

  /**
   * The workspace whose own `tools/scaffold/templates` win over the ones `@stackra/cli` ships, and the fallback
   * LICENSE; the workspace around the cwd by default.
   */
  readonly home?: string | undefined;

  /** The `packages/<category>` folder of a package; a UI package takes `experience` without it. */
  readonly category?: string | undefined;

  /**
   * The entries: a package's optional ones (`react`, `native`; an array, a comma list or `none`), or a UI package's
   * (`console`, `landing`, `native`; every one when absent, at least one when given).
   */
  readonly entries?: string | readonly string[] | undefined;

  /** True adds the module's database folders to a package. */
  readonly data?: boolean | undefined;

  /** One sentence: the package.json description. */
  readonly description?: string | undefined;

  /** One sentence for agents on when to reach for the member. */
  readonly summary?: string | undefined;

  /** Extra npm keywords: an array or a comma list. */
  readonly keywords?: string | readonly string[] | undefined;

  /**
   * `--scope`: an npm scope (`@acme`) or a product key, as `memberNaming` takes it; the app's own `stackra.scope`,
   * else the root runway's `product.key`, by default. It names a package or an app, never a tooling preset.
   */
  readonly scope?: string | undefined;

  /** The display title; title case of the name by default. */
  readonly title?: string | undefined;

  /**
   * `--targets`: an app's build targets, an array or a comma list (`web,pwa,desktop`), written to its
   * `stackra.config.ts`; the kind's template default when absent. Refused for a kind without targets (STA-3664).
   */
  readonly targets?: string | readonly string[] | undefined;

  /** The dev port; the next free one of the kind's range by default. */
  readonly port?: number | undefined;

  /** True lists the files without writing them. */
  readonly dryRun?: boolean | undefined;

  /** False skips formatting the new member with oxfmt. */
  readonly format?: boolean | undefined;
};

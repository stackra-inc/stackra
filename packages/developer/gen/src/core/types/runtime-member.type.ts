/**
 * Stackra file contract:
 * Purpose: `RuntimeMember`, what the experimental runtime-folder planner needs to know about one service member after
 *          `stackra gen` ran in it: where it is, its package.json `imports` map, where each of its runtime packages is
 *          installed, and the text of every file the copy carries (its sources, its `.stackra/entry` and `.stackra/gen`
 *          output, and its generated engine files under `stackra-encore/`).
 * Boundary: a type only. The node reader (`readRuntimeMembers`) fills it from disk; the pure planner
 *           (`planRuntimeFolder`) reads it and never touches the file system.
 * Runtime: isomorphic
 * Governing contract: ADR 0091 (amendment of 2026-12-05, the runtime-folder spike); STA-3269.
 */

/** One service member, as the runtime-folder planner sees it. */
export interface RuntimeMember {
  /** The member folder relative to the repository root, with `/` separators (`services/catalogue`). */
  readonly root: string;

  /**
   * The member's package.json `imports` map as written: a key (`#modules/*`) and its target or targets
   * (`./src/modules/*`). The planner follows each key's targets in order, as Node does for a file that exists.
   */
  readonly imports: Readonly<Record<string, string | readonly string[]>>;

  /**
   * Each runtime package the member's code imports, by package name, and the real folder it is installed in,
   * relative to the repository root (`node_modules/.pnpm/ms@2.1.3/node_modules/ms`). The runtime folder links each
   * name once; two members that resolve one name to two folders are refused.
   */
  readonly packages: Readonly<Record<string, string>>;

  /** Every file the copy carries: the path relative to the member root (`src/modules/x.ts`) and its text. */
  readonly files: ReadonlyMap<string, string>;
}

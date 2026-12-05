/**
 * Stackra file contract:
 * Purpose: `CheckOptions`, the parsed flags of `stackra check` and its aliases: fix, the affected scope and its base,
 *          the phase selection, whether to keep going after a failed phase, the output format and the opt-in test phase.
 * Boundary: type only; `parseCheckOptions` builds it from the command line and an alias's defaults.
 * Runtime: node
 * Governing contract: ADR 0282 (decision 3: the CLI runs every check).
 */

/** The flags of one `stackra check` run. */
export type CheckOptions = {
  /** Apply the fixes each phase can (oxfmt, oxlint autofix, `stackra gen`), then check again. */
  readonly fix: boolean;

  /** Restrict the run to the files changed since `base` (committed, staged, unstaged and untracked). */
  readonly affected: boolean;

  /** The git ref `--affected` and the CI-only checks compare against; `undefined` when not given. */
  readonly base: string | undefined;

  /** The phases to run, in phase order; every phase when `--only` is absent. */
  readonly phases: readonly string[];

  /** Run every selected phase even after one fails (one call for a baseline); false stops at the first failure. */
  readonly keepGoing: boolean;

  /** How findings print: one text line each, a JSON array, or GitHub annotations. */
  readonly format: "text" | "json" | "github";

  /** True runs the opt-in test tiers (`test`, `test-int`). */
  readonly withTests: boolean;

  /**
   * The phases that may be skipped in CI when their tool is missing (`--allow-skip`); in CI any other phase whose tool
   * is missing fails the run. Empty when the flag is absent.
   */
  readonly allowSkip: readonly string[];

  /**
   * `--ci`: run as CI does on any machine: a missing tool fails its phase, and the CI-only phases (the dependency
   * scan) run. CI itself is detected from its variables; this flag asks for the same on a laptop.
   */
  readonly ci: boolean;
};

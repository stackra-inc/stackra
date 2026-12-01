/**
 * Stackra file contract:
 * Purpose: `AgentProjection`, what one `syncAgents` run did or, with `check`, would do: files written, links made, stale
 *          generated files pruned, the count already in place, drift, conflicts (a real file where a generated one or a
 *          link belongs) and broken sources.
 * Boundary: type only.
 * Runtime: isomorphic
 * Governing contract: ADR 0282 (decisions 9 and 10); STA-2941.
 */

/** The outcome of one sync or check run. */
export type AgentProjection = {
  /** Repository-relative files written. */
  readonly written: string[];

  /** Repository-relative links made. */
  readonly linked: string[];

  /** Generated files removed because their source is gone. */
  readonly pruned: string[];

  /** Outputs already up to date. */
  ok: number;

  /** With `check`: outputs that are missing or stale. */
  readonly drift: string[];

  /** Outputs a person wrote, which sync never overwrites. */
  readonly conflict: string[];

  /** Sources that cannot be read or are invalid. */
  readonly broken: string[];
};

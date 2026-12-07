/**
 * Stackra file contract:
 * Purpose: `DesignSourcesOptions`, what `nodeDesignSources` reads its lookups from: the environment (the
 *          `DESIGN_SOURCE_VARIABLES` override each source), the working directory the packages are found from, and
 *          the home folder whose `.claude/skills` holds a skill installed for the user.
 * Boundary: type only; every field defaults (the process's environment, working directory and home folder).
 * Runtime: node
 * Governing contract: ADR 0282 (decision 5); STA-3660.
 */

/** Options of `nodeDesignSources`. */
export type DesignSourcesOptions = {
  /** The environment the lookup variables are read from; defaults to `process.env`. */
  readonly env?: Readonly<Record<string, string | undefined>>;
  /** The working directory; defaults to `process.cwd()`. */
  readonly cwd?: string;
  /** The home folder; defaults to `os.homedir()`. */
  readonly home?: string;
};

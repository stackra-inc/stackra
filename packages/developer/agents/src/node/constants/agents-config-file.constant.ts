/**
 * Stackra file contract:
 * Purpose: `AGENTS_CONFIG_FILE`, the repository's agent configuration, `.agents/agents.yaml`: the tracker whose keys
 *          name branches and spec folders, and the specs folder and rule set the spec gate holds specs to.
 * Boundary: a frozen value.
 * Runtime: node
 * Governing contract: ADR 0282; ADR 0502; STA-2941.
 */

/** The file's repository-relative path. */
export const AGENTS_CONFIG_FILE = ".agents/agents.yaml";

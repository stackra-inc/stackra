/**
 * Stackra file contract:
 * Purpose: `LICENCE_RECORD`, the committed record of each agent skill's and enabled plugin's licence that
 *          `stackra skill-licences` checks against the allowlist. The core repository must have it; an app made by
 *          `stackra create` opts into the check by adding it (STA-3462, R4).
 * Boundary: data only; a repository-relative path.
 * Runtime: node
 * Governing contract: ADR 0174 (licence allow-list); ADR 0258 (agent skills); STA-272; STA-3462.
 */

/** The licence record of the agent skills and plugins, repository-relative. */
export const LICENCE_RECORD = ".agents/skills/.licences.yaml";

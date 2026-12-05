/**
 * Stackra file contract:
 * Purpose: `LOCAL_RESOURCE_URI`, the `stackra://` URIs of the local MCP's resources: the guidelines, every manifest,
 *          gen's refusal catalogue, and the prefixes of one member's manifest, one refusal code, one rule and one
 *          skill (the name follows the prefix).
 * Boundary: data only; `listLocalResources`, `readLocalResource` and the prompts share it, so a listed URI always
 *           reads.
 * Runtime: node
 * Governing contract: ADR 0282 (decision 5); STA-2919; STA-3294 question 8 (the refusal catalogue).
 */

/** The local resource URIs and URI prefixes. */
export const LOCAL_RESOURCE_URI = {
  /** The conventions every change follows. */
  guidelines: "stackra://guidelines",
  /** Every member's committed manifest, as one JSON array. */
  manifest: "stackra://manifest",
  /** One member's manifest: the prefix, then the URI-encoded member key. */
  manifestOf: "stackra://manifest/",
  /** An index of gen's published refusal catalogue (code and summary), as compact JSON. */
  refusals: "stackra://refusals",
  /** One refusal code: the prefix, then the code. */
  refusalOf: "stackra://refusals/",
  /** One rule: the prefix, then its name. */
  rule: "stackra://rules/",
  /** One skill: the prefix, then its name. */
  skill: "stackra://skills/",
} as const;

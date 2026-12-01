/**
 * Stackra file contract:
 * Purpose: `IMPACT_FIELDS`, the `## Impact` questionnaire every Stackra spec answers before it is planned.
 * Boundary: a frozen value; the neutral rules do not ask it.
 * Runtime: isomorphic
 * Governing contract: ADR 0120; ADR 0502; STA-2941 (ported from Figentra Flow 0.11.0).
 */

/** The `- **<field>**:` lines of `## Impact`, in the template's order. */
export const IMPACT_FIELDS: readonly string[] = Object.freeze([
  "Apps touched",
  "Services touched",
  "Packages touched",
  "Cross-service events",
  "Tenancy and data",
  "Secrets",
  "ADR needed",
  "New dependencies",
  "Deploy modes",
  "Licence tier",
  "Docs to update",
  "Lane",
  "Change risk",
]);

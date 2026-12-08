/**
 * Stackra file contract:
 * Purpose: `RequirementCheckKind`, how a requirement is proven done: by an automatic check the platform runs, or by
 *          the member's attestation with a recorded answer.
 * Boundary: codes only; the catalogue names the kind per requirement (data, never code).
 * Runtime: isomorphic
 * Governing contract: ADR 0545 (decision 6, owner answer 3); STA-3735 ("checks where possible").
 */
import { Enum } from "@stackra/contracts";

/**
 * Automatic where the platform can verify it, attested otherwise.
 *
 * @example
 * if (definition.check.kind === RequirementCheckKind.Automatic) await checks.run(definition);
 */
export const RequirementCheckKind = Enum.of({
  /** A checker verifies it (the store connection works, the team is not the platform's, the listing names the member). */
  Automatic: ["automatic", {}],
  /** The member answers the requirement's question; the answer is recorded on the progress and in the audit trail. */
  Attested: ["attested", {}],
});

/** One of the codes above. */
export type RequirementCheckKind = Enum.Value<typeof RequirementCheckKind>;

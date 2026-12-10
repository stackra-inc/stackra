/**
 * Stackra file contract:
 * Purpose: `VerifyAuditChainsOutput`, the output of the `access_log.audit_log_entry.verify@1` job: how many links of
 *          the tenant's access chain and audit chain one run checked (STA-3977 F1).
 * Boundary: a shape class in its own file. A run that finds a break does not return: it logs `audit_chain_broken`
 *           and refuses with `AuditChainBrokenError`, so the job fails and alerts. It registers its schema when the
 *           module loads (STA-339 replaces the registration).
 * Runtime: node
 * Governing contract: ADR 0294 (decisions 4, 13 and 26); ADR 0305 (one declaration per file); ADR 0328; ADR 0212
 *                     (decision 3); STA-3977.
 */
import { Int, registerSchemas, Schema } from "@stackra/validation";
import { z } from "zod";

/**
 * Links checked by one run.
 *
 * @example
 * return VerifyAuditChainsOutput.create({ accessLinks: 120, auditLinks: 48 });
 */
export class VerifyAuditChainsOutput extends Schema {
  /** How many access chain links the run checked. */
  @Int({ min: 0 })
  accessLinks!: number;

  /** How many audit chain links the run checked. */
  @Int({ min: 0 })
  auditLinks!: number;
}

// shortcut: registered here until gen writes the package's #stackra/schemas registration (STA-339).
registerSchemas([
  [
    VerifyAuditChainsOutput,
    z.object({ accessLinks: z.number().int().min(0), auditLinks: z.number().int().min(0) }),
  ],
]);

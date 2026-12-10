/**
 * Stackra file contract:
 * Purpose: `PurgeAuditLogOutput`, the output of the `access_log.audit_log_entry.purge@1` job: how many write audit
 *          entries one run deleted (STA-3977 F6).
 * Boundary: a shape class in its own file; zero is normal for years after install. It registers its schema when the
 *           module loads, so `PurgeAuditLogOutput.create` validates with no generated file (STA-339 replaces the
 *           registration).
 * Runtime: node
 * Governing contract: ADR 0294 (decisions 4, 13 and 26); ADR 0305 (one declaration per file); ADR 0328; STA-3977.
 */
import { Int, registerSchemas, Schema } from "@stackra/validation";
import { z } from "zod";

/**
 * Entries deleted by one run.
 *
 * @example
 * return PurgeAuditLogOutput.create({ deleted: 0 });
 */
export class PurgeAuditLogOutput extends Schema {
  /** How many entries the run deleted. */
  @Int({ min: 0 })
  deleted!: number;
}

// shortcut: registered here until gen writes the package's #stackra/schemas registration (STA-339).
registerSchemas([[PurgeAuditLogOutput, z.object({ deleted: z.number().int().min(0) })]]);

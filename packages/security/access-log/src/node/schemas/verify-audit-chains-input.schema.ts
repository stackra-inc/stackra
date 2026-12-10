/**
 * Stackra file contract:
 * Purpose: `VerifyAuditChainsInput`, the input of the `access_log.audit_log_entry.verify@1` job: no fields, because
 *          the job verifies the whole of the call's tenant's access and audit chains (STA-3977 F1).
 * Boundary: a shape class in its own file; it registers its empty schema when the module loads, so the pipeline and
 *           `create` validate with no generated file (STA-339 replaces the registration).
 * Runtime: node
 * Governing contract: ADR 0294 (decisions 4, 13 and 26); ADR 0305 (one declaration per file); ADR 0328; STA-3977.
 */
import { registerSchemas, Schema } from "@stackra/validation";
import { z } from "zod";

/** The input of a chain verification, which takes no fields. */
export class VerifyAuditChainsInput extends Schema {}

// shortcut: registered here until gen writes the package's #stackra/schemas registration (STA-339).
registerSchemas([[VerifyAuditChainsInput, z.object({})]]);

/**
 * Stackra file contract:
 * Purpose: `AUDIT_CONFIG_SCHEMA`, the zod schema this package ships for `AuditConfig` (exported as `AuditConfig$`): the
 *          running environment, which decides whether an action may run with no `AuditTrail` bound, and how the
 *          `ctx.audit` fields are kept: the extra field names to redact and the size cap (STA-3977 F6).
 * Boundary: the stand-in for what gen writes for this package. `environment` is the closed list `StackraEnvironment`
 *           of @stackra/config, so a misspelt name (`prod`) fails boot instead of reading as some environment, and it
 *           has no default of its own: unset, the pipeline asks the one reader (`readEnvironment`), so this package
 *           never decides that an unset variable is `dev` (STA-2844). `redactFields` adds names to the logger's
 *           built-in list (empty by default) and `maxFieldsBytes` caps the fields' canonical JSON (8 KiB by default,
 *           256 bytes to 64 KiB). The defaults equal `AuditOptions`' (tested).
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decision 26: a package ships its own `X$`); ADR 0212 (decisions 1 and 4); ADR 0296
 *                     (amendment 2026-11-26: the environment comes from the runtime only); STA-1571, STA-2844; STA-3977.
 */
import { StackraEnvironment } from "@stackra/config";
import { Enum } from "@stackra/contracts";
import { z } from "zod";

/** The shipped `AuditConfig$`. */
export const AUDIT_CONFIG_SCHEMA = z.object({
  environment: z.enum(Enum.values(StackraEnvironment)).exactOptional(),
  redactFields: z.array(z.string().min(1)).default([]),
  maxFieldsBytes: z.number().int().min(256).max(65_536).default(8192),
});

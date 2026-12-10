/**
 * Stackra file contract:
 * Purpose: `AuditLogEntryPermissions`, the permissions of the write audit model: `access_log.audit_log_entry.<verb>`,
 *          each with its risk.
 * Boundary: statics only; the value is the risk and nothing else. Keys are derived from the module, the class (minus
 *           `Permissions`) and the static; labels are the derived i18n keys
 *           `access_log::permissions.audit_log_entry.<verb>`. `read` is the permission `AuditQuery` derives; it shows
 *           who did what in the tenant, so it is L1. `export` is the permission `ExportAuditAction` derives; it sends the
 *           whole audit out of the platform (a SIEM, an object store), so it is L2. `purge` and `verify` are the
 *           system permissions of the retention and verification jobs, which no role grants (STA-3977). There is no
 *           write verb: only `PostgresAuditTrailDriver` inserts.
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decisions 16 and 20); ADR 0132 as amended; ADR 0099 (risk); ADR 0465 (decision 4);
 *                     STA-1579 (export); STA-3977.
 */
import { Permission, Permissions } from "@stackra/iam";

/**
 * Referenced as `AuditLogEntryPermissions.read`.
 *
 * @example
 * export class AuditQuery extends Query({ key: "audit_log_entry.search", permission: AuditLogEntryPermissions.read }) {}
 */
export class AuditLogEntryPermissions extends Permissions {
  /** Read the tenant's write audit; L1, as it reveals who acted and how. */
  static readonly read = Permission.L1;

  /** Push the tenant's write audit to the export sink; L2, as the whole audit leaves the platform. */
  static readonly export = Permission.L2;

  /** Delete the entries the audit retention no longer keeps; held only by the platform (STA-3977 F6). */
  static readonly purge = Permission.L4.system();

  /** Verify the tenant's access and audit chains; held only by the platform (STA-3977 F1). */
  static readonly verify = Permission.L4.system();
}

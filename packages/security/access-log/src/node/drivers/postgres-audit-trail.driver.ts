/**
 * Stackra file contract:
 * Purpose: `PostgresAuditTrailDriver`, the `postgres` driver of the `AuditTrail` port of @stackra/actions: each audited
 *          action call becomes the next `AuditLogEntry` of its tenant's audit hash chain, for a host that runs no
 *          separate audit service (the `outbox` driver stays the choice of one that does, such as Figentra OS).
 * Boundary: implements the port only. It writes inside `withTenant` of the call's tenant (`call.scopeId`, the tree
 *           tenant the pipeline's isolation ran as, so a branch user's entry joins its tenant's chain; else the actor's
 *           own claim, for an entry built outside the pipeline), which is a savepoint inside the
 *           caller's transaction, so the success entry the pipeline writes inside the unit of work commits or rolls
 *           back with the call's writes, and a refusal's entry (written after the rollback) gets a transaction of its
 *           own. The chain head is the tenant's highest sequence; two writers that read the same head collide on the
 *           unique (tenant, sequence) index, and the loser retries from a fresh savepoint with the new head, up to five
 *           times, then lets the violation through. An entry in no tenant (a failed sign-in, a webhook rejected at the
 *           platform's URL, a platform call) is never dropped: it joins the platform's own chain under
 *           `PLATFORM_AUDIT_SCOPE_ID`, which no tenant can read (STA-3958). The generated wiring loads this driver
 *           lazily, so it never reaches a browser bundle.
 * Runtime: node
 * Governing contract: ADR 0136 (decision 5); ADR 0212 (decisions 3 and 4); ADR 0465 (decision 4); ADR 0239 (equality
 *                     on `tenant_id`); ADR 0294 (decisions 15 and 16); ADR 0263; ADR 0212 (amendment 9 Dec 2026,
 *                     STA-3958: scope-less entries are kept on the platform chain).
 */
import { AUDIT_WRITE_FAILED } from "@stackra/actions";
import { AuditTrail, type AuditEntry } from "@stackra/actions/contracts";
import { Driver } from "@stackra/container";
import { actingScopeId } from "@stackra/contracts";
import type { Logger, PublicId } from "@stackra/contracts";
import { UniqueViolation } from "@stackra/database";
import type { Repository } from "@stackra/database";
import type { TenantIsolationService } from "@stackra/tenancy/node";

import { PLATFORM_AUDIT_SCOPE_ID } from "#core/constants/platform-audit-scope-id.constant";
import { linkAuditEntry } from "#core/functions/link-audit-entry.function";
import type { AuditLogEntry } from "#node/models/audit-log-entry.model";

/** How many times a write reads the head and inserts before it gives up. */
const ATTEMPTS = 5;

/**
 * Stores each audit entry as the next link of its tenant's audit chain.
 *
 * @example
 * // generated wiring: { port: AuditTrail, candidates: { outbox: …, postgres: … }, deps: { postgres: [Repository<AuditLogEntry>, TenantIsolationService, Logger] } }
 */
export class PostgresAuditTrailDriver extends Driver(AuditTrail) {
  /** The write audit table. */
  private readonly entries: Repository<AuditLogEntry>;

  /** Sets the call's tenant on the write's savepoint or transaction. */
  private readonly tenancy: TenantIsolationService;

  /** Where an entry that could not be chained is reported before its error is rethrown. */
  private readonly logger: Logger;

  /**
   * @param entries - the write audit table, tenant-scoped by its policy.
   * @param tenancy - tenant isolation, for the tenant setting of the write.
   * @param logger - where an entry that could not be chained is reported (`audit_write_failed`).
   */
  constructor(entries: Repository<AuditLogEntry>, tenancy: TenantIsolationService, logger: Logger) {
    super();
    this.entries = entries;
    this.tenancy = tenancy;
    this.logger = logger;
  }

  /**
   * Appends `entry` to its tenant's audit chain.
   *
   * @throws UniqueViolation when the head kept moving under five concurrent writers.
   */
  async record(entry: AuditEntry): Promise<void> {
    const { actor } = entry.call;
    // an entry in no tenant joins the platform's chain: kept and chained, never dropped (STA-3958)
    const scopeId: PublicId =
      entry.call.scopeId ?? actingScopeId(actor) ?? (PLATFORM_AUDIT_SCOPE_ID as PublicId);
    const writer = scopeId === actingScopeId(actor) ? actor : Object.freeze({ ...actor, scopeId });
    for (let attempt = 1; ; attempt++) {
      try {
        await this.tenancy.withTenant(writer, () => this.append(entry));
        return;
      } catch (error) {
        if (!(error instanceof UniqueViolation) || attempt >= ATTEMPTS) {
          // the caller decides what a lost entry means; the log names it without the entry's fields
          this.logger.error(AUDIT_WRITE_FAILED, {
            callId: entry.call.callId,
            key: entry.call.key,
            attempts: attempt,
            error: error instanceof Error ? error.name : typeof error,
          });
          throw error;
        }
      }
    }
  }

  /** Links `entry` after the current head and inserts it. */
  private async append(entry: AuditEntry): Promise<void> {
    // `find` with a limit, never `findOne({})`: the ORM refuses a `findOne` with an empty where
    const [head] = await this.entries.find({}, { orderBy: { sequence: "desc" }, limit: 1 });
    const link = await linkAuditEntry(entry, head ?? undefined);
    await this.entries.insert({ ...link, effects: [...link.effects], fields: { ...link.fields } });
  }
}

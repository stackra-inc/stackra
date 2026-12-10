/**
 * Stackra file contract:
 * Purpose: `PurgeAuditLogAction`, `access_log.audit_log_entry.purge@1`: the nightly job that deletes the write audit
 *          entries older than `AccessLogConfig.auditRetentionDays` (seven years by default, at least one; STA-1579,
 *          STA-3977 F6).
 * Boundary: a job is an action with a `job` surface: unique per tenant, five minutes at most, dispatched at 03:45 UTC
 *           once per tenant on the default queue, after the access-log purge. The only actor is the system, so it gets
 *           no endpoint and no tool; its permission `access_log.audit_log_entry.purge` is a system permission no role
 *           grants. It deletes only through the database's `access_log.purge_audit_log_entries` (`purgeChain`), which
 *           refuses a cutoff inside 365 days, and the tenant's policy limits it to that tenant's rows. Deleting a
 *           chain's oldest links leaves the rest verifiable: `findAuditChainBreak` anchors on the oldest kept link.
 * Runtime: node
 * Governing contract: ADR 0212 (decision 6: retention; amendment of 2026-12-09); ADR 0294 (decisions 16, 18 and 21);
 *                     ADR 0305 (rule 28: the job surface); ADR 0148; STA-1579; STA-3977.
 */
import { Action } from "@stackra/actions";
import type { ActionContext } from "@stackra/actions";
import { ActorKind } from "@stackra/contracts";
import type { Database } from "@stackra/database";

import type { AccessLogConfig } from "#config/access-log.config";
import { purgeChain } from "#node/functions/purge-chain.function";
import type { PurgeAuditLogInput } from "#node/schemas/purge-audit-log-input.schema";
import { PurgeAuditLogOutput } from "#node/schemas/purge-audit-log-output.schema";

/**
 * Deletes the write audit the retention window no longer keeps.
 *
 * @example
 * const { deleted } = await pipeline.execute(PurgeAuditLogAction, {}, { actor: systemActor });
 */
export class PurgeAuditLogAction extends Action({
  key: "audit_log_entry.purge",
  actors: [ActorKind.System],
  job: {
    unique: true,
    timeout: "5m",
    cron: {
      schedule: "45 3 * * *",
      perScope: true,
    },
  },
}) {
  /** The service's database; the purge function runs in the job's transaction and tenant. */
  private readonly database: Database;

  /** The audit retention, read at run time so an override applies on the next tick. */
  private readonly config: AccessLogConfig;

  /**
   * @param database - the service's database.
   * @param config - the access log's configuration.
   */
  constructor(database: Database, config: AccessLogConfig) {
    super();
    this.database = database;
    this.config = config;
  }

  /** Deletes every entry recorded more than `auditRetentionDays` before the call's instant. */
  async handle(_input: PurgeAuditLogInput, ctx: ActionContext): Promise<PurgeAuditLogOutput> {
    const cutoff = new Date(ctx.now());
    cutoff.setUTCDate(cutoff.getUTCDate() - this.config.auditRetentionDays);
    return PurgeAuditLogOutput.create({
      deleted: await purgeChain(this.database, "audit_log_entries", cutoff),
    });
  }
}

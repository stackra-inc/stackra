/**
 * Stackra file contract:
 * Purpose: `VerifyAuditChainsAction`, `access_log.audit_log_entry.verify@1`: the nightly job that verifies the whole of
 *          one tenant's access chain and audit chain (STA-3977 F1). On a break it logs `audit_chain_broken` at error
 *          level and refuses with `AuditChainBrokenError`, so the failed job alerts; on success it reports how many
 *          links it checked.
 * Boundary: a job: unique per tenant, thirty minutes at most, dispatched at 04:15 UTC once per tenant, after the purges.
 *           The only actor is the system; its permission `access_log.audit_log_entry.verify` is a system permission no
 *           role grants. It reads each chain in sequence order, a thousand links a page, and verifies each page with
 *           the last link of the page before it as the anchor, so memory stays flat and the join between pages is
 *           checked too. The oldest kept link anchors the chain, so a purged prefix is not a break. Keyed links verify
 *           with `AccessLogConfig.chainKey` and `previousChainKeys` (`chainKeyRingOf`); a keyed link whose key is not
 *           configured, and a plain link after a keyed one, are breaks. The tenant's policy limits the reads to that
 *           tenant. Anchoring chain heads outside the database (object-lock storage) is a follow-up.
 * Runtime: node
 * Governing contract: ADR 0212 (decision 3: a broken chain fails verification; amendment of 2026-12-09: scheduled
 *                     verification, keyed chains); ADR 0294 (decisions 16, 18 and 21); ADR 0305 (rule 28: the job
 *                     surface); ADR 0148; STA-3977.
 */
import { Action } from "@stackra/actions";
import type { ActionContext } from "@stackra/actions";
import { ActorKind } from "@stackra/contracts";
import type { Logger } from "@stackra/contracts";
import type { Repository } from "@stackra/database";

import type { AccessLogConfig } from "#config/access-log.config";
import type { AccessLink } from "#contracts/types/access-link.type";
import type { AuditLink } from "#contracts/types/audit-link.type";
import { AUDIT_CHAIN_BROKEN } from "#core/constants/audit-chain-broken.constant";
import { AuditChainBrokenError } from "#core/errors/audit-chain-broken.error";
import { chainKeyRingOf } from "#core/functions/chain-key-ring-of.function";
import { findAuditChainBreak } from "#core/functions/find-audit-chain-break.function";
import { findChainBreak } from "#core/functions/find-chain-break.function";
import type { AccessLogEntry } from "#node/models/access-log-entry.model";
import type { AuditLogEntry } from "#node/models/audit-log-entry.model";
import type { VerifyAuditChainsInput } from "#node/schemas/verify-audit-chains-input.schema";
import { VerifyAuditChainsOutput } from "#node/schemas/verify-audit-chains-output.schema";

/** How many links one page reads. */
const PAGE = 1000;

/** A table whose rows are chain links, read a page at a time in sequence order. */
type ChainTable<L> = {
  find: (
    where: { sequence: { $gt: number } },
    options: { orderBy: { sequence: "asc" }; limit: number },
  ) => Promise<readonly L[]>;
};

/**
 * Verifies the call's tenant's two chains.
 *
 * @example
 * const { accessLinks, auditLinks } = await pipeline.execute(VerifyAuditChainsAction, {}, { actor: systemActor });
 */
export class VerifyAuditChainsAction extends Action({
  key: "audit_log_entry.verify",
  actors: [ActorKind.System],
  job: {
    unique: true,
    timeout: "30m",
    cron: {
      schedule: "15 4 * * *",
      perScope: true,
    },
  },
}) {
  /** The access record table, tenant-scoped by its policy. */
  private readonly access: Repository<AccessLogEntry>;

  /** The write audit table, tenant-scoped by its policy. */
  private readonly audit: Repository<AuditLogEntry>;

  /** The chain keys, read at run time so a rotation applies on the next tick. */
  private readonly config: AccessLogConfig;

  /** Where a break is reported. */
  private readonly logger: Logger;

  /**
   * @param access - the access record table.
   * @param audit - the write audit table.
   * @param config - the access log's configuration.
   * @param logger - where a break is reported at error level.
   */
  constructor(
    access: Repository<AccessLogEntry>,
    audit: Repository<AuditLogEntry>,
    config: AccessLogConfig,
    logger: Logger,
  ) {
    super();
    this.access = access;
    this.audit = audit;
    this.config = config;
    this.logger = logger;
  }

  /**
   * Verifies both chains, the access chain first.
   *
   * @throws AuditChainBrokenError when either chain has a broken link.
   */
  async handle(
    _input: VerifyAuditChainsInput,
    ctx: ActionContext,
  ): Promise<VerifyAuditChainsOutput> {
    const { byId } = await chainKeyRingOf(this.config.chainKey, this.config.previousChainKeys);
    const accessLinks = await this.verify(
      "access",
      this.access as unknown as ChainTable<AccessLink>,
      (links) => findChainBreak(links, byId),
      ctx,
    );
    const auditLinks = await this.verify(
      "audit",
      this.audit as unknown as ChainTable<AuditLink>,
      (links) => findAuditChainBreak(links, byId),
      ctx,
    );
    return VerifyAuditChainsOutput.create({ accessLinks, auditLinks });
  }

  /**
   * Reads `table` page by page and checks each page after the last link of the one before.
   *
   * @returns how many links were checked.
   * @throws AuditChainBrokenError at the first broken link.
   */
  private async verify<L extends { readonly sequence: number }>(
    chain: "access" | "audit",
    table: ChainTable<L>,
    check: (links: readonly L[]) => Promise<number | undefined>,
    ctx: ActionContext,
  ): Promise<number> {
    let checked = 0;
    let anchor: L | undefined;
    for (;;) {
      const page = await table.find(
        { sequence: { $gt: anchor?.sequence ?? 0 } },
        { orderBy: { sequence: "asc" }, limit: PAGE },
      );
      if (page.length === 0) return checked;
      // the anchor was verified with the page before, so it re-anchors this one and the join is checked
      const broken = await check(anchor === undefined ? page : [anchor, ...page]);
      if (broken !== undefined) {
        this.logger.error(AUDIT_CHAIN_BROKEN, {
          chain,
          sequence: broken,
          tenant: ctx.scopeId ?? null,
        });
        throw AuditChainBrokenError.create({ chain, sequence: broken });
      }
      checked += page.length;
      anchor = page.at(-1);
      if (page.length < PAGE) return checked;
    }
  }
}

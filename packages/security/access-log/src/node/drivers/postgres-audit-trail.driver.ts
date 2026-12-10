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
 *           times, then lets the violation through. Each link is signed with `AccessLogConfig.chainKey` when one is set
 *           (HMAC-SHA-256 with the key id stored; STA-3977 F1).
 *           A call in no tenant (a platform action) goes into the platform audit chain (STA-3977 F2): the tenant named
 *           by `AccessLogConfig.commandAuditScope`, else the tenant registry's operations tenant (`TenantDirectory`,
 *           read from the container when bound, never injected: a port nobody binds would fail boot). Its entry keeps
 *           a null `scope_id`, so it stays distinguishable from that tenant's own calls. With no such tenant, a
 *           deployed environment refuses: `ready()` fails boot and `record` refuses the call
 *           (`PlatformAuditScopeMissingError`); `dev` and `test` log `audit_write_skipped` and go on. The generated
 *           wiring loads this driver lazily, so it never reaches a browser bundle.
 * Runtime: node
 * Governing contract: ADR 0136 (decision 5); ADR 0212 (decisions 1, 3 and 4; amendment of 2026-12-09: keyed chains,
 *                     platform audit); ADR 0465 (decision 4); ADR 0239 (equality on `tenant_id`); ADR 0294 (decisions
 *                     15 and 16); ADR 0263; ADR 0541 (amendment of 2026-12-09); STA-3977.
 */
import { AuditTrail, type AuditEntry } from "@stackra/actions/contracts";
import { isDeployedEnvironment } from "@stackra/config";
import { Driver } from "@stackra/container";
import type { Container } from "@stackra/container";
import { actingScopeId } from "@stackra/contracts";
import type { Logger, PublicId } from "@stackra/contracts";
import { UniqueViolation } from "@stackra/database";
import type { Repository } from "@stackra/database";
import { TenantDirectory } from "@stackra/tenancy";
import type { TenantIsolationService } from "@stackra/tenancy/node";

import type { AccessLogConfig } from "#config/access-log.config";
import { AUDIT_WRITE_SKIPPED } from "#core/constants/audit-write-skipped.constant";
import { PlatformAuditScopeMissingError } from "#core/errors/platform-audit-scope-missing.error";
import { chainKeyRingOf } from "#core/functions/chain-key-ring-of.function";
import { linkAuditEntry } from "#core/functions/link-audit-entry.function";
import type { ChainKeyRing } from "#core/types/chain-key-ring.type";
import type { AuditLogEntry } from "#node/models/audit-log-entry.model";

/** How many times a write reads the head and inserts before it gives up. */
const ATTEMPTS = 5;

/**
 * Stores each audit entry as the next link of its tenant's audit chain, and each platform action in the platform's.
 *
 * @example
 * // generated wiring: { port: AuditTrail, candidates: { outbox: …, postgres: … }, deps: { postgres: [Repository<AuditLogEntry>, TenantIsolationService, Logger, AccessLogConfig, Container] } }
 */
export class PostgresAuditTrailDriver extends Driver(AuditTrail) {
  /** The write audit table. */
  private readonly entries: Repository<AuditLogEntry>;

  /** Sets the call's tenant on the write's savepoint or transaction. */
  private readonly tenancy: TenantIsolationService;

  /** Where a skipped entry is reported. */
  private readonly logger: Logger;

  /** The chain key, the platform audit scope and the running environment. */
  private readonly config: AccessLogConfig;

  /** Where the optional `TenantDirectory` is read from, when bound. */
  private readonly container: Container | undefined;

  /** The key ring, built on first use and kept. */
  private ring: Promise<ChainKeyRing> | undefined;

  /** The platform audit scope once found; it does not change while the process runs. */
  private platform: PublicId | undefined;

  /**
   * @param entries - the write audit table, tenant-scoped by its policy.
   * @param tenancy - tenant isolation, for the tenant setting of the write.
   * @param logger - where an entry of a call in no tenant is reported in dev and test.
   * @param config - the access log's configuration: the chain key, the platform audit scope, the environment.
   * @param container - the container the tenant registry is read from when bound; a test may leave it out.
   */
  constructor(
    entries: Repository<AuditLogEntry>,
    tenancy: TenantIsolationService,
    logger: Logger,
    config: AccessLogConfig,
    container?: Container,
  ) {
    super();
    this.entries = entries;
    this.tenancy = tenancy;
    this.logger = logger;
    this.config = config;
    this.container = container;
  }

  /**
   * Fails boot in a deployed environment that has no platform audit chain, so no platform action ever runs
   * unaudited; builds the key ring, so a malformed key fails boot too. The `AuditTrail` port has no boot hook, so
   * `AccessLogExplorer` calls it once at bootstrap, when this driver is the bound trail.
   *
   * @throws PlatformAuditScopeMissingError in `preview`, `staging` or `production` with no platform audit scope.
   * @throws RangeError when a configured chain key is shorter than 32 characters.
   */
  async ready(): Promise<void> {
    await this.keys();
    if (!isDeployedEnvironment(this.config.environment)) return;
    if ((await this.platformScope()) === undefined) throw PlatformAuditScopeMissingError.create({});
  }

  /**
   * Appends `entry` to its tenant's audit chain, or a platform action's to the platform audit chain.
   *
   * @throws UniqueViolation when the head kept moving under five concurrent writers.
   * @throws PlatformAuditScopeMissingError for a platform action in a deployed environment with no platform scope.
   */
  async record(entry: AuditEntry): Promise<void> {
    const { actor, callId, key } = entry.call;
    const scopeId = entry.call.scopeId ?? actingScopeId(actor) ?? (await this.platformScope());
    if (scopeId === undefined) {
      if (isDeployedEnvironment(this.config.environment))
        throw PlatformAuditScopeMissingError.create({});
      this.logger.warn(AUDIT_WRITE_SKIPPED, { callId, key });
      return;
    }
    const writer = scopeId === actingScopeId(actor) ? actor : Object.freeze({ ...actor, scopeId });
    for (let attempt = 1; ; attempt++) {
      try {
        await this.tenancy.withTenant(writer, () => this.append(entry));
        return;
      } catch (error) {
        if (!(error instanceof UniqueViolation) || attempt >= ATTEMPTS) throw error;
      }
    }
  }

  /** Links `entry` after the current head, signed with the current key when there is one, and inserts it. */
  private async append(entry: AuditEntry): Promise<void> {
    // `find` with a limit, never `findOne({})`: the ORM refuses a `findOne` with an empty where
    const [head] = await this.entries.find({}, { orderBy: { sequence: "desc" }, limit: 1 });
    const link = await linkAuditEntry(entry, head ?? undefined, (await this.keys()).current);
    await this.entries.insert({ ...link, effects: [...link.effects], fields: { ...link.fields } });
  }

  /** The key ring, built once. */
  private keys(): Promise<ChainKeyRing> {
    this.ring ??= chainKeyRingOf(this.config.chainKey, this.config.previousChainKeys);
    return this.ring;
  }

  /**
   * The tenant whose chain holds platform actions: the configured `commandAuditScope`, else the registry's marked
   * operations tenant when a `TenantDirectory` is bound; undefined when neither names one.
   */
  private async platformScope(): Promise<PublicId | undefined> {
    if (this.platform !== undefined) return this.platform;
    const configured = this.config.commandAuditScope;
    const container = this.container;
    const found =
      configured === ""
        ? container?.has(TenantDirectory) === true
          ? await container.get(TenantDirectory).operationsTenant()
          : undefined
        : (configured as PublicId);
    this.platform = found;
    return found;
  }
}

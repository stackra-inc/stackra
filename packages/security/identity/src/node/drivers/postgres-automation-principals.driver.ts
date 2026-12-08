/**
 * Stackra file contract:
 * Purpose: `PostgresAutomationPrincipalsDriver`, the `postgres` driver of `AutomationPrincipals`: each principal an
 *          automation runs as is one row of `identity.automation_principals` (migration `identity.0005`), live until
 *          revoked.
 * Boundary: acts on the running call's tenant only: an input naming another tenant is refused
 *           (`tenant_scope_mismatch`) before any read or write, the tenant column is the session's (`app.tenant_id`),
 *           never input, and the table's forced policy hides every other tenant's principals (a revoke of one changes
 *           nothing, as the port allows for an unknown id). Minting is idempotent per automation and tenant: the
 *           partial unique index keeps one live principal, so a second publish, or two at once, get the first one.
 *           Every statement names the partition as well as the policy enforcing it. Ids are `prn_` public ids. Raw
 *           SQL with every value bound (ADR 0160).
 * Runtime: node
 * Governing contract: ADR 0541 (decisions 6 and 7.4); ADR 0153 (decision 2); ADR 0098 (decisions 6 and 7); ADR 0239
 *                     (gap C); ADR 0160; ADR 0263; STA-1264.
 */
import { Driver } from "@stackra/container";
import { ActorKind, mintPublicId } from "@stackra/contracts";
import type { Actor, PublicId } from "@stackra/contracts";
import type { Database } from "@stackra/database";
import { TenantScopeMismatchError } from "@stackra/tenancy";
import type { TenantIsolationService } from "@stackra/tenancy/node";

import { AutomationPrincipals } from "#contracts/ports/automation-principals.port";
import type { AutomationPrincipalInput } from "#contracts/types/automation-principal-input.type";

/** The table. */
const PRINCIPALS = '"identity"."automation_principals"';

/** The session's partition, as the table's policy reads it: its tenant, or null outside one. */
const SCOPE = "nullif(current_setting('app.tenant_id', true), '')";

/** The raw-SQL surface of the entity manager this driver uses. */
interface Sql {
  execute: (statement: string, params: readonly unknown[]) => Promise<unknown>;
}

/**
 * Keeps automation principals in Postgres, per tenant.
 *
 * @example
 * // generated wiring: { port: AutomationPrincipals, candidates: { postgres: … }, deps: { postgres: [Database, TenantIsolationService] } }
 * const actor = await principals.mint({ automationId: automation.id, scopeId, name: automation.name });
 */
export class PostgresAutomationPrincipalsDriver extends Driver(AutomationPrincipals) {
  /** The connected database; its entity manager is the running transaction's. */
  private readonly database: Database;

  /** Tells the running call's tenant. */
  private readonly isolation: TenantIsolationService;

  /**
   * @param database - the connected database.
   * @param isolation - the tenant isolation over the same database.
   */
  constructor(database: Database, isolation: TenantIsolationService) {
    super();
    this.database = database;
    this.isolation = isolation;
  }

  /**
   * Implements `AutomationPrincipals.mint`, documented there.
   *
   * @throws RangeError when the automation id is not 1 to 63 characters or the name is not 1 to 200 once trimmed.
   * @throws TenantScopeMismatchError when `input.scopeId` is not the running call's tenant; nothing is read or written.
   */
  async mint(input: AutomationPrincipalInput): Promise<Actor> {
    const name = input.name.trim();
    if (input.automationId === "" || input.automationId.length > 63)
      throw new RangeError("An automation id is 1 to 63 characters");
    if (name === "" || name.length > 200)
      throw new RangeError("An automation's name is 1 to 200 characters");
    if ((input.scopeId ?? "") !== (await this.isolation.currentTenant()))
      throw TenantScopeMismatchError.create();
    const [minted] = (await this.sql().execute(
      // raw-sql: one live principal per automation in the session's partition; a second mint inserts nothing
      `insert into ${PRINCIPALS} (id, tenant_id, automation_id, name) values (?, ${SCOPE}, ?, ?) ` +
        "on conflict ((coalesce(tenant_id, '-')), automation_id) where revoked_at is null do nothing returning id",
      [mintPublicId("prn"), input.automationId, name],
    )) as readonly { readonly id: string }[];
    const id = minted?.id ?? (await this.live(input.automationId));
    return {
      kind: ActorKind.Service,
      id: id as PublicId,
      ...(input.scopeId === undefined ? {} : { scopeId: input.scopeId }),
    };
  }

  /** Implements `AutomationPrincipals.revoke`, documented there: another tenant's principal is left as it is. */
  async revoke(principalId: PublicId): Promise<void> {
    await this.sql().execute(
      // raw-sql: a live principal of the session's partition, named as well as enforced by the policy
      `update ${PRINCIPALS} set revoked_at = now(), updated_at = now() ` +
        `where tenant_id is not distinct from ${SCOPE} and id = ? and revoked_at is null`,
      [principalId],
    );
  }

  /**
   * The live principal of `automationId` in the session's partition, which a mint that inserted nothing found.
   *
   * @throws Error when there is none, which only a revoke between the two statements can cause; the mint is retried.
   */
  private async live(automationId: string): Promise<string> {
    const [row] = (await this.sql().execute(
      // raw-sql: the live principal, named as well as enforced by the policy
      `select id from ${PRINCIPALS} where tenant_id is not distinct from ${SCOPE} ` +
        "and automation_id = ? and revoked_at is null",
      [automationId],
    )) as readonly { readonly id: string }[];
    if (row === undefined)
      throw new Error("The automation's principal was revoked while minting; mint again");
    return row.id;
  }

  /** The running transaction's entity manager, as raw SQL. */
  private sql(): Sql {
    return this.database.em() as unknown as Sql;
  }
}

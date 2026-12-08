/**
 * Stackra file contract:
 * Purpose: `PostgresServicePrincipalsDriver`, the `postgres` driver of `ServicePrincipals`: each service principal the
 *          OS seeds is one row of `identity.service_principals` (migration `identity.0004`). It finds a principal by
 *          its token subject and, for the OS seed, keeps one (`put`).
 * Boundary: a lookup by subject runs before the call's tenant is known, so it asks the system function
 *           `service_principal_by_subject` for the id and tenant id only, then loads the row inside that tenant
 *           (`TenantIsolationService.withTenant`), where the table's forced policy holds. `put` acts on the running
 *           call's tenant only: a principal naming another tenant is refused (`tenant_scope_mismatch`) before any
 *           write, the tenant column is the session's (`app.tenant_id`), never input, and a subject already held by
 *           another principal is refused, never moved. Every tenant statement names the partition as well as the
 *           policy enforcing it. Raw SQL with every value bound (ADR 0160). No secret is kept: the service's
 *           credential is its provider's.
 * Runtime: node
 * Governing contract: ADR 0541 (decisions 6 and 7.4); ADR 0209 (decision 3); ADR 0239 (gaps A and C); ADR 0160; ADR
 *                     0263; STA-2558.
 */
import { Driver } from "@stackra/container";
import { ActorKind, isPublicId } from "@stackra/contracts";
import type { PublicId } from "@stackra/contracts";
import type { Database } from "@stackra/database";
import { TenantScopeMismatchError } from "@stackra/tenancy";
import type { TenantIsolationService } from "@stackra/tenancy/node";

import { ServicePrincipals } from "#contracts/ports/service-principals.port";
import type { ServicePrincipal } from "#contracts/types/service-principal.type";

/** The table. */
const PRINCIPALS = '"identity"."service_principals"';

/** The session's partition, as the table's policy reads it: its tenant, or null outside one. */
const SCOPE = "nullif(current_setting('app.tenant_id', true), '')";

/** A service key: `<product>.<member>`, snake_case parts. */
const SERVICE_KEY = /^[a-z][a-z0-9_]*\.[a-z][a-z0-9_]*$/;

/** The raw-SQL surface of the entity manager this driver uses. */
interface Sql {
  execute: (statement: string, params: readonly unknown[]) => Promise<unknown>;
}

/** What the system function answers: the row's id and its tenant (as `scope_id`), null for a platform principal. */
type Located = { readonly id: string; readonly scope_id: string | null };

/** A selected row. */
type PrincipalRow = {
  readonly id: string;
  readonly scope_id: string | null;
  readonly service_key: string;
};

/** A row as the port's record. */
const principalOf = (row: PrincipalRow): ServicePrincipal =>
  Object.freeze({
    id: row.id as PublicId<"svc">,
    key: row.service_key,
    ...(row.scope_id === null ? {} : { scopeId: row.scope_id as PublicId }),
  });

/**
 * Keeps service principals in Postgres.
 *
 * @example
 * // generated wiring: { port: ServicePrincipals, candidates: { postgres: … }, deps: { postgres: [Database, TenantIsolationService] } }
 * const principal = await servicePrincipals.bySubject(String(claims.sub));
 */
export class PostgresServicePrincipalsDriver extends Driver(ServicePrincipals) {
  /** The connected database; its entity manager is the running transaction's. */
  private readonly database: Database;

  /** Runs the row's load in the principal's tenant and tells the running call's tenant. */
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

  /** Implements `ServicePrincipals.bySubject`, documented there. */
  async bySubject(subject: string): Promise<ServicePrincipal | undefined> {
    if (subject === "" || subject.length > 63) return undefined;
    const [located] = (await this.sql().execute(
      // raw-sql: the system lookup answers the id and tenant only (ADR 0239 gap A)
      'select id, tenant_id as scope_id from "identity"."service_principal_by_subject"(?)',
      [subject],
    )) as readonly Located[];
    if (located === undefined) return undefined;
    const [row] = await this.isolation.withTenant(
      {
        kind: ActorKind.Service,
        id: located.id as PublicId,
        ...(located.scope_id === null ? {} : { scopeId: located.scope_id as PublicId }),
      },
      async () =>
        (await this.sql().execute(
          // raw-sql: the row in its own tenant, named as well as enforced by the policy
          `select id, tenant_id as scope_id, service_key from ${PRINCIPALS} ` +
            `where tenant_id is not distinct from ${SCOPE} and id = ? and subject = ?`,
          [located.id, subject],
        )) as readonly PrincipalRow[],
    );
    return row === undefined ? undefined : principalOf(row);
  }

  /**
   * Keeps `principal` for token subject `subject` in the running call's tenant (none for a platform principal): the
   * OS seed. Seeding the same principal again updates its key.
   *
   * @throws RangeError when the id is not a `svc_` public id, the key is not `<product>.<member>`, the subject is not 1
   *         to 63 characters, or the subject already belongs to another principal; nothing is written.
   * @throws TenantScopeMismatchError when `principal.scopeId` is not the running call's tenant; nothing is written.
   */
  async put(subject: string, principal: ServicePrincipal): Promise<void> {
    if (!isPublicId(principal.id, "svc"))
      throw new RangeError("A service principal's id is a svc_ public id");
    if (!SERVICE_KEY.test(principal.key))
      throw new RangeError("A service principal's key is <product>.<member>");
    if (subject === "" || subject.length > 63)
      throw new RangeError("A token subject is 1 to 63 characters");
    if ((principal.scopeId ?? "") !== (await this.isolation.currentTenant()))
      throw TenantScopeMismatchError.create();
    const rows = (await this.sql().execute(
      // raw-sql: the tenant is the session's; a subject held by another principal is left as it is
      `insert into ${PRINCIPALS} as p (id, tenant_id, subject, service_key) values (?, ${SCOPE}, ?, ?) ` +
        'on conflict ("subject") do update set service_key = excluded.service_key, updated_at = now() ' +
        "where p.id = excluded.id returning p.id",
      [principal.id, subject, principal.key],
    )) as readonly unknown[];
    if (rows.length === 0)
      throw new RangeError("The token subject already belongs to another service principal");
  }

  /** The running transaction's entity manager, as raw SQL. */
  private sql(): Sql {
    return this.database.em() as unknown as Sql;
  }
}

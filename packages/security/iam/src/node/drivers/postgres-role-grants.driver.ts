/**
 * Stackra file contract:
 * Purpose: `PostgresRoleGrantsDriver`, the durable `RoleGrants` store (driver name `postgres`): each role a principal
 *          holds at a scope node is one row of `iam.role_grants`, in the running call's tenant. Beside the port's
 *          idempotent write it answers the reads and the revocation the IAM service's grant screens use (`held`,
 *          `list`, `revoke`), as `MemoryRoleGrantsDriver` does.
 * Boundary: runs in the caller's transaction (a savepoint of the call `CallIsolation` opened), so the tenant and the
 *           granted paths are the call's settings, never input, and it writes no `app.*` setting itself (ADR 0495).
 *           The row's tenant is `app.tenant_id` as the database reads it (null in a platform call: an operator grant).
 *           Before any write or revocation it refuses a node the call may not grant at, with `not_found`, so another
 *           tenant's node is never told apart from a missing one: a tenant call must run in a granted scope and the
 *           node must sit at or below one of its granted paths, and the scope tree, read in the same session, must show
 *           the node at the path the reference carries. Row security then holds whatever the driver did: the forced
 *           tenant policy hides and refuses every other tenant's rows, and the restrictive subtree policy every row
 *           outside the granted paths. A write is one upsert: a live grant is kept (`false`), an expired one is renewed
 *           (`true`). Pages hold 1 to 100 rows (20 when unnamed) in id order, by an opaque cursor, the last row's id. It
 *           authorises nothing: the IAM service's action checks the grantor's rank and step-up before it calls (ADR
 *           0208). Raw SQL with every value bound (ADR 0160).
 * Runtime: node
 * Governing contract: ADR 0541 (decisions 6 and 7.3); ADR 0208 (decisions 1 and 2); ADR 0239; ADR 0347; ADR 0495
 *                     (decisions 1 and 3); ADR 0327 (decisions 3 and 9); ADR 0160; ADR 0263.
 */
import { Driver } from "@stackra/container";
import { isPublicId, mintPublicId } from "@stackra/contracts";
import type { Clock, PublicId, ScopeRef } from "@stackra/contracts";
import type { Database } from "@stackra/database";
import { NotFoundError } from "@stackra/errors";
import { isWithinScope } from "@stackra/scope";
import type { ScopeTree } from "@stackra/scope/contracts";

import { RoleGrants } from "#contracts/index";
import type { Grant, HeldGrant } from "#contracts/index";
import { checkRoleGrant } from "#core/functions/check-role-grant.function";
import { grantOf } from "#core/functions/grant-of.function";
import { grantPageLimit } from "#core/functions/grant-page-limit.function";
import type { GrantPage } from "#core/types/grant-page.type";
import type { GrantPageQuery } from "#core/types/grant-page-query.type";

/** The table. */
const GRANTS = '"iam"."role_grants"';

/** The columns a read returns, the path as text. */
const COLUMNS =
  "id, principal, role, scope_id, scope_path::text as scope_path, expires_at, granted_by";

/**
 * The keyset page, one whole statement for the first page and one after a cursor, so no SQL text is put together from a
 * value at the call (ADR 0160). Ids are compared byte-wise (`collate "C"`), the order the cursor walks.
 */
const LIST = {
  first: `select ${COLUMNS} from ${GRANTS} order by id collate "C" limit ?`,
  after: `select ${COLUMNS} from ${GRANTS} where id collate "C" > ? order by id collate "C" limit ?`,
} as const;

/** The raw-SQL surface of the entity manager this driver uses. */
interface Sql {
  execute: (statement: string, params?: readonly unknown[]) => Promise<unknown>;
}

/** One row as a read returns it. */
interface GrantRow {
  readonly id: string;
  readonly principal: string;
  readonly role: string;
  readonly scope_id: string;
  readonly scope_path: string;
  readonly expires_at: Date | string | null;
  readonly granted_by: string | null;
}

/** The call's isolation as the database holds it. */
interface Session {
  /** The scope node that owns the call's rows (its tenant); absent in a platform call. */
  readonly owner: string | undefined;
  /** The call's granted paths; empty when the call has none. */
  readonly paths: readonly string[];
}

/** `row` as a stored grant with its holder, without absent fields. */
function heldOf(row: GrantRow): HeldGrant {
  return Object.freeze({
    principal: row.principal as PublicId,
    role: row.role,
    scope: Object.freeze({ id: row.scope_id as PublicId<"scp">, path: row.scope_path }),
    ...(row.expires_at === null ? {} : { expiresAt: new Date(row.expires_at) }),
    ...(row.granted_by === null ? {} : { grantedBy: row.granted_by as PublicId }),
  });
}

/**
 * Keeps role grants in Postgres, in the call's tenant.
 *
 * @example
 * // runway.yaml: config.iam.iam_stores.grants: postgres
 * await grants.grant("usr_01j…", { role: "branch_manager", scope: riyadh, grantedBy: actor.id });
 */
export class PostgresRoleGrantsDriver extends Driver(RoleGrants) {
  /** The connected database; each call joins the running transaction. */
  private readonly database: Database;

  /** Shows whether the call can see a node, at which path. */
  private readonly tree: ScopeTree;

  /** The time grants expire against and new ids are minted at. */
  private readonly clock: Clock;

  /**
   * @param database - the connected database.
   * @param tree - the scope tree, read in the call's session.
   * @param clock - the current time.
   */
  constructor(database: Database, tree: ScopeTree, clock: Clock) {
    super();
    this.database = database;
    this.tree = tree;
    this.clock = clock;
  }

  /**
   * Implements `RoleGrants.grant`, documented there: written unless `principal` holds a live `grant.role` at
   * `grant.scope`; an expired one is renewed with the new expiry and grantor.
   *
   * @throws TypeError when the grant is not one a store can keep (`checkRoleGrant`).
   * @throws NotFoundError when the call may not grant at the node; nothing is written.
   */
  async grant(principal: PublicId, grant: Grant): Promise<boolean> {
    checkRoleGrant(grant);
    return this.run(async (sql) => {
      await this.admit(sql, grant.scope);
      const now = this.clock.now();
      const written = (await sql.execute(
        // raw-sql: one upsert; the tenant is the call's setting, never input; a live grant is kept as it is
        `insert into ${GRANTS} (id, tenant_id, principal, role, scope_id, scope_path, expires_at, granted_by, ` +
          "created_at, updated_at) values (?, nullif(current_setting('app.tenant_id', true), ''), ?, ?, ?, " +
          "?::ltree, ?, ?, now(), now()) on conflict (principal, role, scope_id) do update set " +
          "expires_at = excluded.expires_at, granted_by = excluded.granted_by, updated_at = now() " +
          `where ${GRANTS}.expires_at is not null and ${GRANTS}.expires_at <= ? returning id`,
        [
          mintPublicId("rgr", now.getTime()),
          principal,
          grant.role,
          grant.scope.id,
          grant.scope.path,
          grant.expiresAt ?? null,
          grant.grantedBy ?? null,
          now,
        ],
      )) as readonly unknown[];
      return written.length > 0;
    });
  }

  /** The live grants of `principal` the call can see, in path then role order. */
  held(principal: PublicId): Promise<readonly Grant[]> {
    return this.run(async (sql) => {
      const rows = (await sql.execute(
        // raw-sql: row security keeps this to the call's tenant and granted subtree
        `select ${COLUMNS} from ${GRANTS} where principal = ? and (expires_at is null or expires_at > ?) ` +
          'order by scope_path::text collate "C", role collate "C"',
        [principal, this.clock.now()],
      )) as readonly GrantRow[];
      return rows.map((row) => grantOf(heldOf(row)));
    });
  }

  /**
   * A page of the grants the call can see (its tenant's, within its granted subtree), expired ones included, in id
   * order.
   *
   * @throws RangeError for a page size outside 1 to 100 or a cursor this list did not give.
   */
  async list(input: GrantPageQuery = {}): Promise<GrantPage> {
    const limit = grantPageLimit(input.limit);
    if (input.cursor !== undefined && !isPublicId(input.cursor, "rgr"))
      throw new RangeError("The cursor is not one this list gave");
    const after = input.cursor;
    return this.run(async (sql) => {
      const rows = (await sql.execute(
        // raw-sql: a keyset page (LIST); row security keeps it to the call's tenant and granted subtree
        after === undefined ? LIST.first : LIST.after,
        after === undefined ? [limit + 1] : [after, limit + 1],
      )) as readonly GrantRow[];
      const page = rows.slice(0, limit);
      return {
        items: page.map(heldOf),
        nextCursor: rows.length > limit ? (page.at(-1)?.id ?? null) : null,
      };
    });
  }

  /**
   * Ends `principal`'s `role` at `scope`.
   *
   * @returns `true` when a grant was removed, `false` when the call holds none there.
   * @throws TypeError when the role or the scope is not one a store keeps (`checkRoleGrant`).
   * @throws NotFoundError when the call may not grant at the node; nothing is removed.
   */
  async revoke(principal: PublicId, role: string, scope: ScopeRef): Promise<boolean> {
    checkRoleGrant({ role, scope });
    return this.run(async (sql) => {
      await this.admit(sql, scope);
      const removed = (await sql.execute(
        // raw-sql: row security hides every row of another tenant or outside the granted subtree
        `delete from ${GRANTS} where principal = ? and role = ? and scope_id = ? returning id`,
        [principal, role, scope.id],
      )) as readonly unknown[];
      return removed.length > 0;
    });
  }

  /**
   * Refuses, with `not_found`, a node the call may not grant at: a tenant call with no granted scope, a node outside
   * every granted path, or one the scope tree does not show at the path the reference carries.
   */
  private async admit(sql: Sql, scope: ScopeRef): Promise<void> {
    const { owner, paths } = await this.session(sql);
    if (owner !== undefined && paths.length === 0) throw NotFoundError.create();
    if (paths.length > 0 && !paths.some((granted) => isWithinScope(scope.path, granted)))
      throw NotFoundError.create();
    const node = await this.tree.node(scope.id as PublicId<"scp">);
    if (node?.path !== scope.path) throw NotFoundError.create();
  }

  /** The call's owning scope (its tenant) and granted paths, as the running transaction holds them. */
  private async session(sql: Sql): Promise<Session> {
    const [row] = (await sql.execute(
      // raw-sql: the isolation settings are transaction state, which only SQL reads
      "select nullif(current_setting('app.tenant_id', true), '') as owner, " +
        "nullif(current_setting('app.scope_paths', true), '') as paths",
    )) as readonly { readonly owner: string | null; readonly paths: string | null }[];
    return {
      owner: row?.owner ?? undefined,
      paths: row?.paths === null || row?.paths === undefined ? [] : row.paths.split("|"),
    };
  }

  /** Runs `work` in the running transaction (a savepoint of it), or in one of its own outside any. */
  private run<T>(work: (sql: Sql) => Promise<T>): Promise<T> {
    return this.database.transaction(() => work(this.database.em() as unknown as Sql));
  }
}

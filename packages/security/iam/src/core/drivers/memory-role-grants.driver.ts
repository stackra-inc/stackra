/**
 * Stackra file contract:
 * Purpose: `MemoryRoleGrantsDriver`, the `RoleGrants` store held in memory (driver name `memory`), for dev, tests and the
 *          showcase: the port's idempotent write, plus the reads and the revocation the IAM service's grant screens use
 *          (`held`, `list`, `revoke`), with the same answers as `PostgresRoleGrantsDriver`.
 * Boundary: process-local and unsynchronised; never a production store: `IamStoresConfig` refuses `memory` when
 *           `STACKRA_ENVIRONMENT` is `preview`, `staging` or `production` (ADR 0541 decision 5). It has no tenant or
 *           scope session, so it keeps one list for the process and checks shape only (`checkRoleGrant`); the Postgres
 *           driver adds the call's tenant and granted paths. A grant is held once per principal, role and node; an
 *           expired one counts for nothing and is replaced by a new write. Pages are in write order, 1 to 100 rows (20
 *           when unnamed), by an opaque cursor this driver gave. It authorises nothing: the IAM service's action checks
 *           the grantor's rank and step-up before it calls (ADR 0208).
 * Runtime: isomorphic
 * Governing contract: ADR 0541 (decisions 5 and 7.3); ADR 0266 (decision 2: memory first, never deployed); ADR 0208
 *                     (decisions 1 and 2); ADR 0263 (a driver is named by its class: `memory`).
 */
import { Driver } from "@stackra/container";
import type { Clock, PublicId, ScopeRef } from "@stackra/contracts";

import { RoleGrants } from "#contracts/ports/role-grants.port";
import type { Grant } from "#contracts/types/grant.type";
import type { HeldGrant } from "#contracts/types/held-grant.type";
import { checkRoleGrant } from "#core/functions/check-role-grant.function";
import { grantOf } from "#core/functions/grant-of.function";
import { grantPageLimit } from "#core/functions/grant-page-limit.function";
import type { GrantPage } from "#core/types/grant-page.type";
import type { GrantPageQuery } from "#core/types/grant-page-query.type";

/** One kept grant and its place in write order. */
interface Row {
  readonly seq: number;
  readonly held: HeldGrant;
}

/** The key of a principal's role at a node. */
const keyOf = (principal: PublicId, role: string, scope: ScopeRef): string =>
  `${principal}\u0000${role}\u0000${scope.id}`;

/**
 * Role grants held in memory.
 *
 * @example
 * const grants = new MemoryRoleGrantsDriver(clock);
 * await grants.grant("usr_01j…", { role: "owner", scope: root, grantedBy: "svc_01j…" }); // true
 */
export class MemoryRoleGrantsDriver extends Driver(RoleGrants) {
  /** The grants by principal, role and node. */
  private readonly rows = new Map<string, Row>();

  /** The next write's place in order. */
  private seq = 0;

  /** The time grants expire against. */
  private readonly clock: Clock;

  /**
   * @param clock - the current time.
   */
  constructor(clock: Clock) {
    super();
    this.clock = clock;
  }

  /**
   * Implements `RoleGrants.grant`, documented there: written unless `principal` holds a live `grant.role` at
   * `grant.scope`; an expired one is replaced.
   *
   * @throws TypeError when the grant is not one a store can keep (`checkRoleGrant`).
   */
  async grant(principal: PublicId, grant: Grant): Promise<boolean> {
    checkRoleGrant(grant);
    const key = keyOf(principal, grant.role, grant.scope);
    const kept = this.rows.get(key);
    if (kept !== undefined && this.isLive(kept.held)) return false;
    this.seq += 1;
    // a renewal moves the grant to the end of write order, as its new place says
    this.rows.delete(key);
    const held: HeldGrant = Object.freeze({ ...grantOf({ principal, ...grant }), principal });
    this.rows.set(key, { seq: this.seq, held });
    return true;
  }

  /** The live grants of `principal`, in path then role order. */
  async held(principal: PublicId): Promise<readonly Grant[]> {
    const live = [...this.rows.values()]
      .map((row) => row.held)
      .filter((held) => held.principal === principal && this.isLive(held))
      .map(grantOf);
    live.sort(byPathThenRole);
    return live;
  }

  /**
   * A page of every kept grant, expired ones included (the IAM service shows and cleans them), in write order.
   *
   * @throws RangeError when the page size is not 1 to 100, or the cursor is not a write-order place this list gave.
   */
  async list(input: GrantPageQuery = {}): Promise<GrantPage> {
    const limit = grantPageLimit(input.limit);
    const after = cursorOf(input.cursor);
    // a Map iterates in insertion order and a renewal re-inserts, so write order is kept without a sort
    const rows = [...this.rows.values()].filter((row) => row.seq > after);
    const page = rows.slice(0, limit);
    return {
      items: page.map((row) => row.held),
      nextCursor: rows.length > limit ? String(page.at(-1)?.seq) : null,
    };
  }

  /**
   * Ends `principal`'s `role` at `scope`.
   *
   * @returns `true` when a grant was removed, `false` when there was none.
   * @throws TypeError when the role or the scope is not one a store keeps (`checkRoleGrant`).
   */
  async revoke(principal: PublicId, role: string, scope: ScopeRef): Promise<boolean> {
    checkRoleGrant({ role, scope });
    return this.rows.delete(keyOf(principal, role, scope));
  }

  /** Whether `held` has not expired at the clock's now. */
  private isLive(held: HeldGrant): boolean {
    return held.expiresAt === undefined || held.expiresAt.getTime() > this.clock.now().getTime();
  }
}

/** Orders grants by node path, then by role. */
function byPathThenRole(a: Grant, b: Grant): number {
  if (a.scope.path !== b.scope.path) return a.scope.path < b.scope.path ? -1 : 1;
  return a.role < b.role ? -1 : a.role > b.role ? 1 : 0;
}

/** The write-order place after which a page starts; 0 when no cursor is given. */
function cursorOf(cursor: string | undefined): number {
  if (cursor === undefined) return 0;
  if (!/^[1-9]\d{0,15}$/.test(cursor)) throw new RangeError("The cursor is not one this list gave");
  return Number(cursor);
}

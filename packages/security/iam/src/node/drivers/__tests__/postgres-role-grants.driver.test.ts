/**
 * Stackra file contract:
 * Purpose: unit tests of `PostgresRoleGrantsDriver` over a scripted database: it is the `RoleGrants` driver; before a
 *          write or a revocation it refuses with `not_found` a tenant call that runs in no granted scope, a node outside
 *          every granted path and a node the scope tree does not show at the reference's path, and then runs no
 *          statement; a platform call with no granted path (the operator bootstrap) may grant; the write takes the
 *          tenant from the call's setting, never from its parameters, and answers whether a row came back; `held` reads
 *          live grants at the clock's now and drops absent fields; `list` pages by id and refuses a size outside 1 to
 *          100 or a cursor that is not a grant id; malformed input is refused before any statement.
 * Boundary: test only; the database records each statement and answers from a script, so no Postgres runs. Row security
 *           itself is proven on real Postgres in `role-grants-isolation.int.test.ts`.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0541 (decisions 6 and 7.3); ADR 0495; ADR 0208 (decisions 1 and 2).
 */
import { Driver } from "@stackra/container";
import { Clock, type PublicId, type ScopeRef } from "@stackra/contracts";
import type { Database } from "@stackra/database";
import { isRefusal, NotFoundError } from "@stackra/errors";
import { MemoryScopeTreeDriver } from "@stackra/scope";
import { describe, expect, it } from "@stackra/testing";

import { RoleGrants } from "#contracts/index";
import { PostgresRoleGrantsDriver } from "#node/drivers/postgres-role-grants.driver";

const NOW = new Date("2026-12-06T10:00:00.000Z");
const ROOT: ScopeRef = { id: "scp_01j9z3k4m5n6p7q8r9s0t1v2r0", path: "platform" };
const ACME: ScopeRef = { id: "scp_01j9z3k4m5n6p7q8r9s0t1v2a0", path: "platform.app.acme" };
const RIYADH: ScopeRef = { id: "scp_01j9z3k4m5n6p7q8r9s0t1v2a1", path: "platform.app.acme.riyadh" };
const GLOBEX: ScopeRef = { id: "scp_01j9z3k4m5n6p7q8r9s0t1v2g0", path: "platform.app.globex" };
const ADA = "usr_01j9z3k4m5n6p7q8r9s0t1v2d1" as PublicId<"usr">;

/** A clock stopped at `NOW`. */
class FixedClockDriver extends Driver(Clock) {
  /** Always `NOW`. */
  now(): Date {
    return new Date(NOW);
  }
}

/** One statement the driver ran. */
interface Ran {
  readonly sql: string;
  readonly params: readonly unknown[];
}

/**
 * A driver over a database whose call runs in the owning scope `owner` with `paths` granted, answering each data statement with
 * `rows`.
 */
function setUp(options: {
  readonly owner?: string;
  readonly paths?: string;
  readonly rows?: readonly unknown[];
}) {
  const ran: Ran[] = [];
  const em = {
    execute: async (sql: string, params: readonly unknown[] = []) => {
      ran.push({ sql, params });
      if (sql.includes("current_setting('app.scope_paths'"))
        return [{ owner: options.owner ?? null, paths: options.paths ?? null }];
      return options.rows ?? [];
    },
  };
  const database = {
    transaction: async <T>(work: () => Promise<T>) => work(),
    em: () => em,
  } as unknown as Database;
  const tree = new MemoryScopeTreeDriver().seed(
    [ROOT, ACME, RIYADH, GLOBEX].map((node) => ({ ...node, level: "x", name: node.path })),
  );
  const driver = new PostgresRoleGrantsDriver(database, tree, new FixedClockDriver());
  /** The statements past the session read. */
  const data = () =>
    ran.filter((statement) => !statement.sql.includes("current_setting('app.scope_paths'"));
  return { driver, ran, data };
}

/** The refusal `work` rejects with. */
const refusalOf = (work: Promise<unknown>): Promise<unknown> =>
  work.then(
    () => undefined,
    (error: unknown) => error,
  );

describe(PostgresRoleGrantsDriver, () => {
  it("is the RoleGrants driver", () => {
    expect(setUp({}).driver).toBeInstanceOf(RoleGrants);
  });

  it("refuses a tenant call that runs in no granted scope, before any write", async () => {
    const { driver, data } = setUp({ owner: ACME.id });
    const refused = await refusalOf(driver.grant(ADA, { role: "owner", scope: ACME }));
    expect(isRefusal(refused, NotFoundError)).toBe(true);
    expect(data()).toEqual([]);
  });

  it("refuses a node outside every granted path, as not_found, before any write or revocation", async () => {
    const { driver, data } = setUp({ owner: ACME.id, paths: `${RIYADH.path}` });
    expect(
      isRefusal(await refusalOf(driver.grant(ADA, { role: "clerk", scope: ACME })), NotFoundError),
    ).toBe(true);
    expect(isRefusal(await refusalOf(driver.revoke(ADA, "clerk", GLOBEX)), NotFoundError)).toBe(
      true,
    );
    expect(data()).toEqual([]);
  });

  it("refuses a node the tree does not show at the reference's path", async () => {
    const { driver, data } = setUp({ owner: ACME.id, paths: ACME.path });
    const moved: ScopeRef = { id: GLOBEX.id, path: "platform.app.acme.globex" };
    expect(
      isRefusal(await refusalOf(driver.grant(ADA, { role: "clerk", scope: moved })), NotFoundError),
    ).toBe(true);
    const missing: ScopeRef = { id: "scp_01j9z3k4m5n6p7q8r9s0t1v2zz", path: "platform.app.acme.x" };
    expect(
      isRefusal(
        await refusalOf(driver.grant(ADA, { role: "clerk", scope: missing })),
        NotFoundError,
      ),
    ).toBe(true);
    expect(data()).toEqual([]);
  });

  it("writes in the call's tenant, taken from its setting, and answers whether a row came back", async () => {
    const written = setUp({
      owner: ACME.id,
      paths: `${GLOBEX.path}|${ACME.path}`,
      rows: [{ id: "rgr_x" }],
    });
    const expiresAt = new Date("2027-01-01T00:00:00.000Z");
    expect(await written.driver.grant(ADA, { role: "clerk", scope: RIYADH, expiresAt })).toBe(true);
    const [insert] = written.data();
    expect(insert?.sql).toContain('insert into "iam"."role_grants"');
    expect(insert?.sql).toContain("nullif(current_setting('app.tenant_id', true), '')");
    expect(insert?.sql).toContain("on conflict (principal, role, scope_id) do update");
    expect(insert?.params.slice(1)).toEqual([
      ADA,
      "clerk",
      RIYADH.id,
      RIYADH.path,
      expiresAt,
      null,
      NOW,
    ]);
    expect(insert?.params).not.toContain(ACME.id);
    expect(String(insert?.params[0])).toMatch(/^rgr_[0-9a-z]{26}$/);
    const kept = setUp({ owner: ACME.id, paths: ACME.path, rows: [] });
    expect(await kept.driver.grant(ADA, { role: "clerk", scope: ACME })).toBe(false);
  });

  it("lets a platform call with no granted path grant at the root (the operator bootstrap)", async () => {
    const { driver, data } = setUp({ rows: [{ id: "rgr_x" }] });
    const grantor = "svc_01j9z3k4m5n6p7q8r9s0t1v2s1" as PublicId<"svc">;
    expect(await driver.grant(ADA, { role: "owner", scope: ROOT, grantedBy: grantor })).toBe(true);
    expect(data()[0]?.params).toContain(grantor);
  });

  it("reads a principal's live grants at the clock's now, without absent fields", async () => {
    const { driver, data } = setUp({
      owner: ACME.id,
      rows: [
        {
          id: "rgr_1",
          principal: ADA,
          role: "clerk",
          scope_id: RIYADH.id,
          scope_path: RIYADH.path,
          expires_at: "2027-01-01T00:00:00.000Z",
          granted_by: null,
        },
        {
          id: "rgr_2",
          principal: ADA,
          role: "owner",
          scope_id: ACME.id,
          scope_path: ACME.path,
          expires_at: null,
          granted_by: "usr_01j9z3k4m5n6p7q8r9s0t1v2g9",
        },
      ],
    });
    expect(await driver.held(ADA)).toEqual([
      { role: "clerk", scope: RIYADH, expiresAt: new Date("2027-01-01T00:00:00.000Z") },
      { role: "owner", scope: ACME, grantedBy: "usr_01j9z3k4m5n6p7q8r9s0t1v2g9" },
    ]);
    expect(data()[0]?.params).toEqual([ADA, NOW]);
  });

  it("pages by id with one row more than the page, and refuses a bad size or cursor", async () => {
    const row = (id: string) => ({
      id,
      principal: ADA,
      role: "clerk",
      scope_id: ACME.id,
      scope_path: ACME.path,
      expires_at: null,
      granted_by: null,
    });
    const first = "rgr_01j9z3k4m5n6p7q8r9s0t1v2w1";
    const second = "rgr_01j9z3k4m5n6p7q8r9s0t1v2w2";
    const { driver, data } = setUp({ owner: ACME.id, rows: [row(first), row(second)] });
    const page = await driver.list({ limit: 1 });
    expect(page.items.map((held) => held.principal)).toEqual([ADA]);
    expect(page.nextCursor).toBe(first);
    await driver.list({ limit: 1, cursor: first });
    expect(data().map((statement) => statement.params)).toEqual([[2], [first, 2]]);
    await expect(driver.list({ limit: 0 })).rejects.toThrow(RangeError);
    await expect(driver.list({ limit: 101 })).rejects.toThrow(RangeError);
    await expect(driver.list({ cursor: "mbr_01j9z3k4m5n6p7q8r9s0t1v2w1" })).rejects.toThrow(
      /not one this list gave/,
    );
  });

  it("revokes inside the granted subtree and answers whether a row went", async () => {
    const gone = setUp({ owner: ACME.id, paths: ACME.path, rows: [{ id: "rgr_x" }] });
    expect(await gone.driver.revoke(ADA, "clerk", RIYADH)).toBe(true);
    expect(gone.data()[0]?.sql).toContain('delete from "iam"."role_grants"');
    expect(gone.data()[0]?.params).toEqual([ADA, "clerk", RIYADH.id]);
    const none = setUp({ owner: ACME.id, paths: ACME.path, rows: [] });
    expect(await none.driver.revoke(ADA, "clerk", RIYADH)).toBe(false);
  });

  it("refuses malformed input before any statement", async () => {
    const { driver, ran } = setUp({ owner: ACME.id, paths: ACME.path });
    await expect(driver.grant(ADA, { role: "", scope: ACME })).rejects.toThrow(TypeError);
    await expect(driver.revoke(ADA, "clerk", { id: ACME.id, path: "Platform" })).rejects.toThrow(
      TypeError,
    );
    expect(ran).toEqual([]);
  });
});

/**
 * Stackra file contract:
 * Purpose: unit tests of `PostgresServicePrincipalsDriver`: it is the `ServicePrincipals` driver; a lookup asks the
 *          system function for the id and tenant only and loads the row inside that tenant; an unknown or empty
 *          subject finds nothing; `put` refuses a bad id, key or subject and a principal of another tenant before any
 *          write, writes the tenant from the session, and refuses a subject another principal holds.
 * Boundary: test only; the database and the isolation are recording fakes, so no SQL runs. Row security and the
 *           system function are proven in `service-principals-isolation.int.test.ts`.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0541 (decisions 6 and 7.4); ADR 0209 (decision 3).
 */
import type { PublicId } from "@stackra/contracts";
import type { Database } from "@stackra/database";
import { isRefusal } from "@stackra/errors";
import { TenantScopeMismatchError } from "@stackra/tenancy";
import type { TenantIsolationService } from "@stackra/tenancy/node";
import { describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { ServicePrincipals } from "#contracts/ports/service-principals.port";
import type { ServicePrincipal } from "#contracts/types/service-principal.type";
import { PostgresServicePrincipalsDriver } from "#node/drivers/postgres-service-principals.driver";

const ACME = "scp_01j9z3k4m5n6p7q8r9s0t1v2a1" as PublicId<"scp">;
const SVC = "svc_01j9z3k4m5n6p7q8r9s0t1v2s1" as PublicId<"svc">;
const SUBJECT = "312909075212468632";

/** The driver over a recording database whose statements answer `answers` in turn, in the session of `scope`. */
function setUp(answers: readonly unknown[] = [], scope = "") {
  const queue = [...answers];
  const execute = vi.fn(async (_sql: string, _params: readonly unknown[]) => queue.shift() ?? []);
  const database = { em: () => ({ execute }) } as unknown as Database;
  const isolation = {
    currentTenant: vi.fn(async () => scope),
    withTenant: vi.fn(async (_actor: unknown, work: () => Promise<unknown>) => work()),
  };
  const driver = new PostgresServicePrincipalsDriver(
    database,
    isolation as unknown as TenantIsolationService,
  );
  return { execute, isolation, driver };
}

/** A principal of `ACME`. */
const PRINCIPAL: ServicePrincipal = { id: SVC, key: "ship.shipping", scopeId: ACME };

describe(PostgresServicePrincipalsDriver, () => {
  it("is a ServicePrincipals driver", () => {
    expect(setUp().driver).toBeInstanceOf(ServicePrincipals);
  });

  it("locates the subject through the system function, then loads it inside its tenant", async () => {
    const { execute, isolation, driver } = setUp([
      [{ id: SVC, scope_id: ACME }],
      [{ id: SVC, scope_id: ACME, service_key: "ship.shipping" }],
    ]);
    await expect(driver.bySubject(SUBJECT)).resolves.toEqual(PRINCIPAL);
    expect(execute.mock.calls[0]).toEqual([
      'select id, tenant_id as scope_id from "identity"."service_principal_by_subject"(?)',
      [SUBJECT],
    ]);
    expect(isolation.withTenant).toHaveBeenCalledWith(
      { kind: "service", id: SVC, scopeId: ACME },
      expect.any(Function),
    );
    expect(execute.mock.calls[1]?.[1]).toEqual([SVC, SUBJECT]);
  });

  it("answers a platform principal without a tenant", async () => {
    const { driver } = setUp([
      [{ id: SVC, scope_id: null }],
      [{ id: SVC, scope_id: null, service_key: "os.identity" }],
    ]);
    await expect(driver.bySubject(SUBJECT)).resolves.toEqual({ id: SVC, key: "os.identity" });
  });

  it("answers undefined for an unknown subject, and for an empty one without a query", async () => {
    const unknown = setUp([[]]);
    await expect(unknown.driver.bySubject(SUBJECT)).resolves.toBeUndefined();
    expect(unknown.isolation.withTenant).not.toHaveBeenCalled();
    const empty = setUp();
    await expect(empty.driver.bySubject("")).resolves.toBeUndefined();
    expect(empty.execute).not.toHaveBeenCalled();
  });

  it("puts a principal with the session's tenant, never the input's", async () => {
    const { execute, driver } = setUp([[{ id: SVC }]], ACME);
    await driver.put(SUBJECT, PRINCIPAL);
    const [sql, params] = execute.mock.calls[0] ?? [];
    expect(sql).toContain("nullif(current_setting('app.tenant_id', true), '')");
    expect(params).toEqual([SVC, SUBJECT, "ship.shipping"]);
  });

  it.each([
    [
      "an id that is not svc_",
      SUBJECT,
      { ...PRINCIPAL, id: "svc_ship.shipping" as PublicId<"svc"> },
    ],
    ["a key that is not <product>.<member>", SUBJECT, { ...PRINCIPAL, key: "shipping" }],
    ["an empty subject", "", PRINCIPAL],
  ])("refuses %s before any write", async (_name, subject, principal) => {
    const { execute, driver } = setUp([], ACME);
    await expect(driver.put(subject, principal)).rejects.toThrow(RangeError);
    expect(execute).not.toHaveBeenCalled();
  });

  it("refuses a principal of another tenant before any write", async () => {
    const { execute, driver } = setUp([], "scp_01j9z3k4m5n6p7q8r9s0t1v2b2");
    const refused = await driver.put(SUBJECT, PRINCIPAL).catch((error: unknown) => error);
    expect(isRefusal(refused, TenantScopeMismatchError)).toBe(true);
    expect(execute).not.toHaveBeenCalled();
  });

  it("refuses a subject another principal holds", async () => {
    const { driver } = setUp([[]], ACME);
    await expect(driver.put(SUBJECT, PRINCIPAL)).rejects.toThrow(/another service principal/);
  });
});

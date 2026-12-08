/**
 * Stackra file contract:
 * Purpose: unit tests of `PostgresAutomationPrincipalsDriver`: it is the `AutomationPrincipals` driver; a mint refuses
 *          an input of another tenant and a bad automation id or name before any statement, inserts a `prn_` principal
 *          with the session's tenant and answers a `service` actor, and when the insert finds a live principal it
 *          answers that one; a revoke names the partition.
 * Boundary: test only; the database and the isolation are recording fakes, so no SQL runs. Row security and the
 *           one-live-principal index are proven in `automation-principals-isolation.int.test.ts`.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0269; ADR 0541 (decisions 6 and 7.4); ADR 0153 (decision 2).
 */
import { isPublicId, type PublicId } from "@stackra/contracts";
import type { Database } from "@stackra/database";
import { isRefusal } from "@stackra/errors";
import { TenantScopeMismatchError } from "@stackra/tenancy";
import type { TenantIsolationService } from "@stackra/tenancy/node";
import { describe, expect, it } from "@stackra/testing";
import { vi } from "vitest";

import { AutomationPrincipals } from "#contracts/ports/automation-principals.port";
import { PostgresAutomationPrincipalsDriver } from "#node/drivers/postgres-automation-principals.driver";

const ACME = "scp_01j9z3k4m5n6p7q8r9s0t1v2a1" as PublicId<"scp">;
const PRN = "prn_01j9z3k4m5n6p7q8r9s0t1v2p1" as PublicId<"prn">;

/** The driver over a recording database whose statements answer `answers` in turn, in the session of `scope`. */
function setUp(answers: readonly unknown[] = [], scope = "") {
  const queue = [...answers];
  const execute = vi.fn(async (_sql: string, _params: readonly unknown[]) => queue.shift() ?? []);
  const database = { em: () => ({ execute }) } as unknown as Database;
  const isolation = { currentTenant: vi.fn(async () => scope) };
  const driver = new PostgresAutomationPrincipalsDriver(
    database,
    isolation as unknown as TenantIsolationService,
  );
  return { execute, driver };
}

describe(PostgresAutomationPrincipalsDriver, () => {
  it("is an AutomationPrincipals driver", () => {
    expect(setUp().driver).toBeInstanceOf(AutomationPrincipals);
  });

  it("mints a prn_ service principal with the session's tenant", async () => {
    const { execute, driver } = setUp([[{ id: PRN }]], ACME);
    const actor = await driver.mint({ automationId: "aut_1", scopeId: ACME, name: " Welcome " });
    expect(actor).toEqual({ kind: "service", id: PRN, scopeId: ACME });
    const [sql, params] = execute.mock.calls[0] ?? [];
    expect(sql).toContain("nullif(current_setting('app.tenant_id', true), '')");
    expect(sql).toContain("where revoked_at is null do nothing returning id");
    expect(isPublicId(params?.[0], "prn")).toBe(true);
    expect(params?.slice(1)).toEqual(["aut_1", "Welcome"]);
    expect(params).not.toContain(ACME);
  });

  it("answers the live principal when the insert finds one", async () => {
    const { execute, driver } = setUp([[], [{ id: PRN }]]);
    await expect(driver.mint({ automationId: "aut_1", name: "Welcome" })).resolves.toEqual({
      kind: "service",
      id: PRN,
    });
    expect(execute.mock.calls[1]?.[1]).toEqual(["aut_1"]);
  });

  it("refuses an input of another tenant before any statement", async () => {
    const { execute, driver } = setUp([], "scp_01j9z3k4m5n6p7q8r9s0t1v2b2");
    const refused = await driver
      .mint({ automationId: "aut_1", scopeId: ACME, name: "Welcome" })
      .catch((error: unknown) => error);
    expect(isRefusal(refused, TenantScopeMismatchError)).toBe(true);
    expect(execute).not.toHaveBeenCalled();
  });

  it.each([
    ["an empty automation id", { automationId: "", name: "Welcome" }],
    ["a blank name", { automationId: "aut_1", name: "  " }],
  ])("refuses %s before any statement", async (_name, input) => {
    const { execute, driver } = setUp();
    await expect(driver.mint(input)).rejects.toThrow(RangeError);
    expect(execute).not.toHaveBeenCalled();
  });

  it("revokes a live principal of the session's partition", async () => {
    const { execute, driver } = setUp([], ACME);
    await driver.revoke(PRN);
    const [sql, params] = execute.mock.calls[0] ?? [];
    expect(sql).toContain("tenant_id is not distinct from");
    expect(sql).toContain("revoked_at is null");
    expect(params).toEqual([PRN]);
  });
});

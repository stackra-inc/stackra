/**
 * Stackra file contract:
 * Purpose: `requirementsHarness()`, the Requirements Center's services wired in memory for unit tests: the real
 *          catalogue (the bundled store pack), state, check, case, center and gate services over per-scope row lists,
 *          the testing fakes for the probe, listing source and support desk, fake settings, and a fake isolation
 *          service that switches the active scope the way `TenantIsolationService.withTenant` does.
 * Boundary: test only. The per-scope lists stand in for row-level security so the services' scoping is exercised (a
 *           call reads the active scope's rows only; the queue rows are written only in a platform call); the real
 *           policies are proven on Postgres by `requirements-isolation.int.test.ts`.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; `.agents/rules/tenancy.md` (points 7 and 8).
 */
import type { Actor } from "@stackra/contracts";
import { fakeSettings } from "@stackra/settings/testing";
import type { TenantIsolationService } from "@stackra/tenancy/node";

import { BundledRequirementCatalogueSourceDriver } from "#node/drivers/bundled-requirement-catalogue-source.driver";
import { RequirementAuditEntry } from "#node/models/requirement-audit-entry.model";
import { RequirementCase } from "#node/models/requirement-case.model";
import { RequirementState } from "#node/models/requirement-state.model";
import { RequirementsSettings } from "#node/requirements.settings";
import { PublishingGateService } from "#node/services/publishing-gate.service";
import { RequirementCaseService } from "#node/services/requirement-case.service";
import { RequirementCatalogueService } from "#node/services/requirement-catalogue.service";
import { RequirementCenterService } from "#node/services/requirement-center.service";
import { RequirementCheckService } from "#node/services/requirement-check.service";
import { RequirementStateService } from "#node/services/requirement-state.service";
import { StoreConnectionProbeFake } from "#testing/store-connection-probe.fake";
import { StoreListingSourceFake } from "#testing/store-listing-source.fake";
import { SupportDeskFake } from "#testing/support-desk.fake";

/** Two member scopes. */
export const SCOPE_A = "scp_01jab3k4m5n6p7q8r9s0t1v2a1";
export const SCOPE_B = "scp_01jab3k4m5n6p7q8r9s0t1v2b1";

/** A where clause's equality fields matched against a row. */
const matches = (row: object, where: object): boolean =>
  Object.entries(where).every(([key, value]) => (row as Record<string, unknown>)[key] === value);

/**
 * Everything wired; `as(scope)` sets the scope a member call runs in.
 *
 * @example
 * const h = requirementsHarness();
 * await h.center.start("duns_number", h.call());
 */
export function requirementsHarness(
  settings: Partial<RequirementsSettings> = { platformLegalNames: ["Figentra"] },
) {
  /** The scope the running call is in; undefined is a platform call. */
  let active: string | undefined = SCOPE_A;
  const states = new Map<string, RequirementState[]>();
  const audits = new Map<string, RequirementAuditEntry[]>();
  const cases: RequirementCase[] = [];
  const rowsOf = <T>(map: Map<string, T[]>): T[] => {
    if (active === undefined) return [];
    const rows = map.get(active) ?? [];
    map.set(active, rows);
    return rows;
  };

  const tenancy = {
    withTenant: async <T>(actor: Actor, work: () => Promise<T>): Promise<T> => {
      const previous = active;
      active = actor.scopeId;
      try {
        return await work();
      } finally {
        active = previous;
      }
    },
  } as unknown as TenantIsolationService;
  const reader = fakeSettings([[RequirementsSettings, settings]]);

  const auditRepo = {
    create: (data: Partial<RequirementAuditEntry>) => {
      const entry = Object.assign(new RequirementAuditEntry(), data);
      rowsOf(audits).push(entry);
      return entry;
    },
    find: async (where: { requirementId: string }) =>
      rowsOf(audits)
        .filter((entry) => entry.requirementId === where.requirementId)
        .reverse(),
  };
  const stateService = new RequirementStateService(auditRepo as never);
  Object.assign(stateService, {
    find: async (where: object) => rowsOf(states).filter((row) => matches(row, where)),
    findOne: async (where: object) => rowsOf(states).find((row) => matches(row, where)) ?? null,
    create: (data: Partial<RequirementState>) => {
      const row = Object.assign(new RequirementState(), { tenantId: active }, data);
      rowsOf(states).push(row);
      return row;
    },
  });

  const caseService = new RequirementCaseService(tenancy);
  /** The queue rows a call sees: all of them in a platform call, none in a member call (row-level security). */
  const visibleCases = () => (active === undefined ? cases : []);
  Object.assign(caseService, {
    // The caller's unit of work flush the sync makes first; the harness keeps every row in memory already.
    em: () => ({ flush: async () => undefined }),
    deleteWhere: async (where: object) => {
      const before = cases.length;
      for (const row of visibleCases().filter((entry) => matches(entry, where))) {
        cases.splice(cases.indexOf(row), 1);
      }
      return before - cases.length;
    },
    updateWhere: async (where: object, data: object) => {
      const hits = visibleCases().filter((entry) => matches(entry, where));
      for (const row of hits) Object.assign(row, data);
      return hits.length;
    },
    insert: async (data: Partial<RequirementCase>) => {
      const row = Object.assign(new RequirementCase(), data, { tenantId: active ?? null });
      cases.push(row);
      return row;
    },
    find: async (where: object) => visibleCases().filter((entry) => matches(entry, where)),
  });

  const catalogue = new RequirementCatalogueService(
    new BundledRequirementCatalogueSourceDriver(),
    reader,
  );
  const probe = new StoreConnectionProbeFake();
  const listings = new StoreListingSourceFake();
  const desk = new SupportDeskFake();
  const checks = new RequirementCheckService(probe, listings, reader);
  const center = new RequirementCenterService(
    catalogue,
    stateService,
    checks,
    caseService,
    desk,
    reader,
  );
  const gate = new PublishingGateService(tenancy, stateService, catalogue);

  return {
    catalogue,
    states: stateService,
    cases: caseService,
    checks,
    center,
    gate,
    probe,
    listings,
    desk,
    /** Every queue row, as the database holds them (past row-level security). */
    allCases: cases,
    /** The state rows of one scope, as the database holds them. */
    rowsIn: (scope: string) => states.get(scope) ?? [],
    /** The audit entries of one scope, as the database holds them. */
    auditsIn: (scope: string) => audits.get(scope) ?? [],
    /** Runs the next calls in `scope` (undefined: a platform call). */
    as: (scope: string | undefined) => {
      active = scope;
    },
    /** A member's call at `at`. */
    call: (at = new Date("2026-12-08T10:00:00Z")) => ({
      actorId: "usr_01jab3k4m5n6p7q8r9s0t1v2u1",
      at,
    }),
  };
}

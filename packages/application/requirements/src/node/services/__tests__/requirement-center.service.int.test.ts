/**
 * Stackra file contract:
 * Purpose: integration test of the Requirements Center's services on real Postgres, through the ORM, as a NOBYPASSRLS
 *          role: a member's change writes its state and audit rows in its own scope and the staff-queue row as a
 *          platform row in the same call (the caller's changes are flushed under its own tenant before the platform
 *          call); another scope reads none of them; only a platform call reads the queue; and the publishing gate
 *          answers each scope from its own rows.
 * Boundary: integration tier (`.int`): Docker through `usePostgres`, or the Testbed's Postgres. Every call runs inside
 *           `asTenant` (the isolation driver) with `set local role requirements_app`, so row-level security is real.
 *           The ports are the testing fakes; settings are fake.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022; ADR 0182 (integration tier); ADR 0239; `.agents/rules/tenancy.md` (points 7 and 8);
 *                     STA-3735.
 */
import type { PublicId } from "@stackra/contracts";
import {
  compileMigration,
  Database,
  type Repository,
  registerModelPartners,
  repositoryOf,
} from "@stackra/database";
import { usePostgres } from "@stackra/database/testing";
import { fakeSettings } from "@stackra/settings/testing";
import { BelongsToTenantMacro, TenantIsolationService } from "@stackra/tenancy/node";
import { asTenant } from "@stackra/tenancy/testing";
import { beforeAll, describe, expect, it } from "@stackra/testing";

import { CreateRequirementsTablesMigration } from "#node/database/migrations/0001-create-requirements-tables.migration";
import { AppendOnlyRequirementAuditEntriesMigration } from "#node/database/migrations/0002-append-only-requirement-audit-entries.migration";
import { BundledRequirementCatalogueSourceDriver } from "#node/drivers/bundled-requirement-catalogue-source.driver";
import { REQUIREMENTS_ENTITIES } from "#node/entities.gen";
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

registerModelPartners([
  [RequirementStateService, RequirementState],
  [RequirementCaseService, RequirementCase],
]);

const postgres = usePostgres({
  entities: REQUIREMENTS_ENTITIES,
  migrations: [CreateRequirementsTablesMigration, AppendOnlyRequirementAuditEntriesMigration].map(
    (migration, index) =>
      compileMigration(migration, {
        schema: "requirements",
        createsSchema: index === 0,
        macros: [BelongsToTenantMacro],
      }),
  ),
});

/** Two member scopes. */
const ACME = "scp_01jab3k4m5n6p7q8r9s0t1v2a1" as PublicId<"scp">;
const GLOBEX = "scp_01jab3k4m5n6p7q8r9s0t1v2b1" as PublicId<"scp">;

/** The services, wired over the connected database. */
function services() {
  const reader = fakeSettings([[RequirementsSettings, { platformTeamIds: ["FIGENTRA01"] }]]);
  // repositoryOf answers the abstract token class; its body is a concrete CrudService over the audit entries.
  const AuditRepository = repositoryOf(
    RequirementAuditEntry,
  ) as unknown as new () => Repository<RequirementAuditEntry>;
  const states = new RequirementStateService(new AuditRepository());
  const tenancy = new TenantIsolationService(Database.current());
  const cases = new RequirementCaseService(tenancy);
  const catalogue = new RequirementCatalogueService(
    new BundledRequirementCatalogueSourceDriver(),
    reader,
  );
  const checks = new RequirementCheckService(
    new StoreConnectionProbeFake(),
    new StoreListingSourceFake(),
    reader,
  );
  const center = new RequirementCenterService(
    catalogue,
    states,
    checks,
    cases,
    new SupportDeskFake(),
    reader,
  );
  return { states, cases, center, gate: new PublishingGateService(tenancy, states, catalogue) };
}

/** Runs `work` in `scope` (undefined: a platform call) as the unprivileged role, so row-level security applies. */
function as<T>(
  scope: PublicId<"scp"> | undefined,
  work: (s: ReturnType<typeof services>) => Promise<T>,
): Promise<T> {
  return asTenant(scope, async () => {
    await Database.current().em().execute("set local role requirements_app");
    return work(services());
  });
}

/** A member's call. */
const call = () => ({ actorId: "usr_01jab3k4m5n6p7q8r9s0t1v2u1", at: new Date() });

describe("the Requirements Center on Postgres", () => {
  beforeAll(async () => {
    const em = postgres.database.em();
    for (const statement of [
      "create role requirements_app nologin nobypassrls",
      "grant usage on schema requirements to requirements_app",
      "grant select, insert, update, delete on all tables in schema requirements to requirements_app",
    ])
      await em.execute(statement);
  }, 120_000);

  it("writes a member's rows in its scope and the queue row as a platform row, in one call", async () => {
    const conversation = await as(ACME, ({ center }) =>
      center.contactSupport("duns_number", "Apple cannot find our number", call()),
    );
    expect(conversation.conversationId).toBe("conv_1");
    await as(ACME, ({ center }) => center.attest("app_identity", "yes", call()));
    const em = postgres.database.em();
    expect(
      await em.execute(
        "select tenant_id, requirement_id from requirements.requirement_states order by requirement_id",
      ),
    ).toEqual([
      { tenant_id: "scp_01jab3k4m5n6p7q8r9s0t1v2a1", requirement_id: "app_identity" },
      { tenant_id: "scp_01jab3k4m5n6p7q8r9s0t1v2a1", requirement_id: "duns_number" },
    ]);
    expect(
      await em.execute("select tenant_id, scope_id, reason from requirements.requirement_cases"),
    ).toEqual([
      { tenant_id: null, scope_id: "scp_01jab3k4m5n6p7q8r9s0t1v2a1", reason: "support_requested" },
    ]);
    expect(
      await em.execute("select distinct tenant_id from requirements.requirement_audit_entries"),
    ).toEqual([{ tenant_id: "scp_01jab3k4m5n6p7q8r9s0t1v2a1" }]);
  });

  it("keeps another scope off the member's rows and the queue", async () => {
    expect(await as(GLOBEX, ({ states }) => states.snapshots())).toEqual([]);
    expect(await as(GLOBEX, ({ states }) => states.history("duns_number"))).toEqual([]);
    expect(await as(GLOBEX, ({ cases }) => cases.queue(null))).toEqual([]);
    expect(await as(ACME, ({ cases }) => cases.queue(null))).toEqual([]);
    const queue = await as(undefined, ({ cases }) => cases.queue(null));
    expect(queue.map((entry) => entry.scopeId)).toEqual([ACME]);
  });

  it("answers the gate for each scope from its own rows", async () => {
    await as(ACME, async ({ center }) => {
      await center.attest("duns_number", "123456789", call());
      await center.complete("duns_number", call());
    });
    const acme = await as(undefined, ({ gate }) => gate.missing(ACME, "app_store"));
    const globex = await as(undefined, ({ gate }) => gate.missing(GLOBEX, "app_store"));
    expect(acme.map((item) => item.id)).not.toContain("duns_number");
    expect(globex.map((item) => item.id)).toContain("duns_number");
  });
});

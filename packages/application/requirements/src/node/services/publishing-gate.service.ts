/**
 * Stackra file contract:
 * Purpose: `PublishingGateService`, the publishing gate: the required requirements of one store a member's scope has
 *          not done. The mobile job (runway's `runMobileJob`, through `requirementsGateOf`) refuses a member's
 *          own-account build while the list is not empty.
 * Boundary: read only. It opens an isolation call in the asked scope (the requirements job actor with that `scopeId`),
 *           so it reads that scope's rows only, whatever call it runs in; the scope comes from the build request (the
 *           OS event that started the job), checked to be a scope id by the isolation service.
 * Runtime: node
 * Governing contract: ADR 0545 (owner answer 3); STA-3734; STA-3735 ("publishing gate").
 */
import { Service } from "@stackra/container";
import type { PublicId } from "@stackra/contracts";
import type { TenantIsolationService } from "@stackra/tenancy/node";

import type { RequirementStore } from "#contracts/enums/requirement-store.enum";
import type { MissingRequirement } from "#contracts/types/missing-requirement.type";
import { missingFor } from "#core/functions/missing-for.function";
import { REQUIREMENTS_JOB_ACTOR } from "#node/constants/requirements-job-actor.constant";
import type { RequirementCatalogueService } from "#node/services/requirement-catalogue.service";
import type { RequirementStateService } from "#node/services/requirement-state.service";

/**
 * Asked once per store before a build.
 *
 * @example
 * const missing = await gate.missing("scp_01…", "app_store"); // [] lets the build run
 */
export class PublishingGateService extends Service {
  /** Opens the call in the member's scope. */
  private readonly tenancy: TenantIsolationService;

  /** The scope's progress. */
  private readonly states: RequirementStateService;

  /** The resolved catalogue. */
  private readonly catalogue: RequirementCatalogueService;

  /**
   * @param tenancy - the isolation service of @stackra/tenancy.
   * @param states - the scope's progress.
   * @param catalogue - the resolved catalogue.
   */
  constructor(
    tenancy: TenantIsolationService,
    states: RequirementStateService,
    catalogue: RequirementCatalogueService,
  ) {
    super();
    this.tenancy = tenancy;
    this.states = states;
    this.catalogue = catalogue;
  }

  /**
   * The required items of `store` the scope has not done, in catalogue order.
   *
   * @throws TypeError when `scopeId` is not a scope id (`scp_…`).
   * @throws CatalogueInvalidError when the catalogue cannot be resolved (the gate never opens on a broken catalogue).
   */
  missing(scopeId: string, store: RequirementStore): Promise<MissingRequirement[]> {
    const actor = { ...REQUIREMENTS_JOB_ACTOR, scopeId: scopeId as PublicId };
    return this.tenancy.withTenant(actor, async () =>
      missingFor(await this.catalogue.current(), await this.states.snapshots(), store),
    );
  }
}

/**
 * Stackra file contract:
 * Purpose: `ListRequirementsQuery`, `requirements.requirement.list@1`: the caller's scope's Requirements Center, one
 *          checklist per store (App Store, Google Play) with every requirement's status, next step, guided steps,
 *          answer and last check, and whether publishing may go ahead.
 * Boundary: read only. Resolves the catalogue for the call (settings and packs), reads the scope's state rows (row-level
 *           security keeps them to the scope) and joins them with `checklistOf`. Also an MCP tool (queries are by
 *           default), so an agent can tell a member what is left.
 * Runtime: node
 * Governing contract: ADR 0294 (decisions 2, 16 and 21); ADR 0305; STA-3735 ("listing, per member and per store, every
 *                     requirement with its status and the next step").
 */
import { Query, type QueryContext } from "@stackra/actions";
import { ActorKind, Enum, HttpMethod } from "@stackra/contracts";

import { RequirementStore } from "#contracts/enums/requirement-store.enum";
import { checklistOf } from "#core/functions/checklist-of.function";
import { RequirementsOverview } from "#core/schemas/requirements-overview.schema";
import { RequirementStatePermissions } from "#node/access/requirement-state.permissions";
import type { ListRequirementsInput } from "#node/schemas/list-requirements-input.schema";
import type { RequirementCatalogueService } from "#node/services/requirement-catalogue.service";
import type { RequirementStateService } from "#node/services/requirement-state.service";

/**
 * The page's one read.
 *
 * @example
 * const { checklists } = await pipeline.execute(ListRequirementsQuery, {}, { actor });
 */
export class ListRequirementsQuery extends Query({
  key: "requirement.list",
  permission: RequirementStatePermissions.read,
  actors: [ActorKind.User, ActorKind.Agent, ActorKind.Service],
  endpoint: { method: HttpMethod.Get, path: "/app/requirements" },
}) {
  /** The resolved catalogue. */
  private readonly catalogue: RequirementCatalogueService;

  /** The scope's progress. */
  private readonly states: RequirementStateService;

  /**
   * @param catalogue - the resolved catalogue.
   * @param states - the scope's progress.
   */
  constructor(catalogue: RequirementCatalogueService, states: RequirementStateService) {
    super();
    this.catalogue = catalogue;
    this.states = states;
  }

  /** One checklist per store, in `RequirementStore` order. */
  async handle(_input: ListRequirementsInput, _ctx: QueryContext): Promise<RequirementsOverview> {
    const catalogue = await this.catalogue.current();
    const snapshots = await this.states.snapshots();
    return RequirementsOverview.create({
      catalogueVersion: catalogue.version,
      checklists: Enum.values(RequirementStore).map((store) =>
        checklistOf(catalogue, snapshots, store),
      ),
    });
  }
}

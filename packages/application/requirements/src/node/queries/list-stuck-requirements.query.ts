/**
 * Stackra file contract:
 * Purpose: `ListStuckRequirementsQuery`, `requirements.requirement.stuck@1`: the staff queue of member scopes stuck on
 *          a requirement (waiting on themselves, waiting on the store too long, or asking support), oldest first.
 * Boundary: read only. The rows are platform rows, so a platform staff call sees the whole queue and a member's call
 *           sees nothing (row-level security), even with the permission. Ids, statuses and dates only.
 * Runtime: node
 * Governing contract: ADR 0239; STA-3735 ("Figentra staff see a queue of members stuck on a requirement").
 */
import { Query, type QueryContext } from "@stackra/actions";
import { ActorKind, HttpMethod } from "@stackra/contracts";

import { RequirementCasePermissions } from "#node/access/requirement-case.permissions";
import type { ListStuckRequirementsInput } from "#node/schemas/list-stuck-requirements-input.schema";
import { StuckRequirementCase } from "#node/schemas/stuck-requirement-case.schema";
import { StuckRequirements } from "#node/schemas/stuck-requirements.schema";
import type { RequirementCaseService } from "#node/services/requirement-case.service";

/**
 * The staff queue page's read.
 *
 * @example
 * const { cases } = await pipeline.execute(ListStuckRequirementsQuery, { reason: null }, { actor: staff });
 */
export class ListStuckRequirementsQuery extends Query({
  key: "requirement.stuck",
  permission: RequirementCasePermissions.read,
  actors: [ActorKind.User, ActorKind.Agent],
  endpoint: { method: HttpMethod.Get, path: "/app/requirements/stuck" },
}) {
  /** The staff queue. */
  private readonly cases: RequirementCaseService;

  /**
   * @param cases - the staff queue.
   */
  constructor(cases: RequirementCaseService) {
    super();
    this.cases = cases;
  }

  /** The queue visible to the caller. */
  async handle(input: ListStuckRequirementsInput, _ctx: QueryContext): Promise<StuckRequirements> {
    const rows = await this.cases.queue(input.reason);
    return StuckRequirements.create({
      cases: rows.map((row) =>
        StuckRequirementCase.create({
          scopeId: row.scopeId,
          requirementId: row.requirementId,
          status: row.status,
          reason: row.reason,
          since: row.since.toISOString(),
          supportConversationId: row.supportConversationId,
        }),
      ),
    });
  }
}

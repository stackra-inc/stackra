/**
 * Stackra file contract:
 * Purpose: `RequirementHistoryQuery`, `requirements.requirement.history@1`: one requirement's audit trail in the
 *          caller's scope, newest first: who started, answered, waited, checked, asked support, was reminded or
 *          completed it, and when.
 * Boundary: read only; row-level security keeps the entries to the caller's scope. The answer appears in an
 *           `attested` entry's detail, as the member recorded it.
 * Runtime: node
 * Governing contract: ADR 0294 (decisions 2, 16 and 21); STA-3735 ("with an audit trail").
 */
import { Query, type QueryContext } from "@stackra/actions";
import { ActorKind, HttpMethod } from "@stackra/contracts";

import { RequirementStatePermissions } from "#node/access/requirement-state.permissions";
import type { RequirementHistoryInput } from "#node/schemas/requirement-history-input.schema";
import { RequirementHistory } from "#node/schemas/requirement-history.schema";
import { RequirementHistoryEntry } from "#node/schemas/requirement-history-entry.schema";
import type { RequirementStateService } from "#node/services/requirement-state.service";

/**
 * The drawer's history tab.
 *
 * @example
 * const { entries } = await pipeline.execute(RequirementHistoryQuery, { requirementId: "duns_number" }, { actor });
 */
export class RequirementHistoryQuery extends Query({
  key: "requirement.history",
  permission: RequirementStatePermissions.read,
  actors: [ActorKind.User, ActorKind.Agent, ActorKind.Service],
  endpoint: { method: HttpMethod.Get, path: "/app/requirements/:requirementId/history" },
}) {
  /** The scope's progress and trail. */
  private readonly states: RequirementStateService;

  /**
   * @param states - the scope's progress and trail.
   */
  constructor(states: RequirementStateService) {
    super();
    this.states = states;
  }

  /** The entries, newest first, with dates as ISO 8601. */
  async handle(input: RequirementHistoryInput, _ctx: QueryContext): Promise<RequirementHistory> {
    const entries = await this.states.history(input.requirementId);
    return RequirementHistory.create({
      requirementId: input.requirementId,
      entries: entries.map((entry) =>
        RequirementHistoryEntry.create({
          kind: entry.kind,
          fromStatus: entry.fromStatus,
          toStatus: entry.toStatus,
          detail: entry.detail,
          actorId: entry.actorId,
          at: entry.at.toISOString(),
          catalogueVersion: entry.catalogueVersion,
        }),
      ),
    });
  }
}

/**
 * Stackra file contract:
 * Purpose: `RequirementCaseService`, the staff queue: keeps one platform row per member scope stuck on a requirement
 *          (`sync`) and lists the queue (`queue`).
 * Boundary: `sync` first flushes the caller's pending changes in the caller's own tenant, then runs inside a platform
 *           isolation call (`TenantIsolationService.withTenant` with the requirements job
 *           actor, a savepoint of the caller's transaction), so its rows are platform rows (`tenantId` null) whatever
 *           scope the caller acts in, and a member's own call can never read them. It writes ids, statuses and dates
 *           only. `queue` reads in the caller's call: a platform staff call sees the rows, a member call sees none
 *           (row-level security). Called after every change and by the daily job, so a missed sync heals.
 * Runtime: node
 * Governing contract: ADR 0239; ADR 0323 (decision 3); STA-3735 ("Figentra staff see a queue of members stuck on a
 *                     requirement").
 */
import { SortDirection } from "@stackra/contracts";
import { CrudService } from "@stackra/database";
import type { TenantIsolationService } from "@stackra/tenancy/node";

import type { StuckReason } from "#contracts/enums/stuck-reason.enum";
import type { RequirementDefinition } from "#contracts/types/requirement-definition.type";
import { stuckReasonOf } from "#core/functions/stuck-reason-of.function";
import type { ProgressSnapshot } from "#core/types/progress-snapshot.type";
import { REQUIREMENTS_JOB_ACTOR } from "#node/constants/requirements-job-actor.constant";
import type { RequirementCase } from "#node/models/requirement-case.model";

/**
 * The queue's writer and reader.
 *
 * @example
 * await this.cases.sync(scopeId, snapshot, definition, ctx.now(), stuckAfterDays);
 */
export class RequirementCaseService extends CrudService<RequirementCase> {
  /** Opens the platform call the queue rows are written in. */
  private readonly tenancy: TenantIsolationService;

  /**
   * @param tenancy - the isolation service of @stackra/tenancy.
   */
  constructor(tenancy: TenantIsolationService) {
    super();
    this.tenancy = tenancy;
  }

  /**
   * Adds, updates or removes the queue row of one scope and requirement, from the requirement's current progress.
   *
   * @param scopeId - the member's scope, from the state row (never from input).
   */
  async sync(
    scopeId: string,
    snapshot: ProgressSnapshot,
    definition: RequirementDefinition | undefined,
    now: Date,
    stuckAfterDays: number,
  ): Promise<void> {
    const reason = stuckReasonOf(snapshot, definition, now, { stuckAfterDays });
    const where = { scopeId, requirementId: snapshot.requirementId };
    // Write the caller's pending changes (the member's state, its audit entries and events) under the caller's own
    // tenant first: the platform call below must flush only the queue row, never the member's rows.
    await this.em().flush();
    await this.tenancy.withTenant(REQUIREMENTS_JOB_ACTOR, async () => {
      if (reason === null) {
        await this.deleteWhere(where);
        return;
      }
      // Waiting on the store counts from when the wait began; anything else from the last activity.
      const since = reason === "waiting_on_store" ? snapshot.statusSince : snapshot.updatedAt;
      const fields = {
        status: snapshot.status,
        reason,
        since,
        supportConversationId: snapshot.supportConversationId,
      };
      const updated = await this.updateWhere(where, fields);
      if (updated === 0) await this.insert({ ...where, ...fields });
    });
  }

  /** The queue visible to the caller, oldest first, optionally of one reason. */
  queue(reason: StuckReason | null): Promise<RequirementCase[]> {
    return this.find(reason === null ? {} : { reason }, { orderBy: { since: SortDirection.Asc } });
  }
}

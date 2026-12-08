/**
 * Stackra file contract:
 * Purpose: `SendRequirementRemindersAction`, `requirements.requirement.remind@1`: the daily job that records a Notify
 *          reminder (`requirement.reminder_due`) for each requirement a member has left in progress past the reminder
 *          window, and refreshes the scope's staff-queue rows.
 * Boundary: a job is an action run from a queue; its `job` surface names the cron that dispatches it once per scope
 *           (`perScope`), and gen checks the cron's `input` against `SendRequirementRemindersInput`. The only actor is
 *           the system, so it gets no endpoint and no tool. Its permission is system-held
 *           (`RequirementStatePermissions.remind`). A reminder goes out at most once per window per requirement.
 * Runtime: node
 * Governing contract: ADR 0294 (decisions 16, 18 and 21); ADR 0305 (rule 28: the job surface); ADR 0148 (queue and
 *                     scheduler); STA-3735 ("reminders go out through Notify when a member is waiting on themselves").
 */
import { Action, type ActionContext } from "@stackra/actions";
import { ActorKind } from "@stackra/contracts";

import { RequirementStatePermissions } from "#node/access/requirement-state.permissions";
import type { SendRequirementRemindersInput } from "#node/schemas/send-requirement-reminders-input.schema";
import { SendRequirementRemindersOutput } from "#node/schemas/send-requirement-reminders-output.schema";
import type { RequirementCenterService } from "#node/services/requirement-center.service";

/**
 * `unique: true`: one run per scope at a time.
 *
 * @example
 * await pipeline.execute(SendRequirementRemindersAction, { limit: 1000 }, { actor: system });
 */
export class SendRequirementRemindersAction extends Action({
  key: "requirement.remind",
  permission: RequirementStatePermissions.remind,
  actors: [ActorKind.System],
  job: {
    unique: true,
    timeout: "5m",
    retries: 3,
    cron: { schedule: "0 7 * * *", perScope: true, input: { limit: 1000 } },
  },
}) {
  /** Does the work. */
  private readonly center: RequirementCenterService;

  /**
   * @param center - the Requirements Center's work.
   */
  constructor(center: RequirementCenterService) {
    super();
    this.center = center;
  }

  /** Reminds and refreshes the queue for the run's scope. */
  async handle(
    input: SendRequirementRemindersInput,
    ctx: ActionContext,
  ): Promise<SendRequirementRemindersOutput> {
    return SendRequirementRemindersOutput.create(
      await this.center.remind(input.limit, { actorId: ctx.actor.id, at: ctx.now() }),
    );
  }
}

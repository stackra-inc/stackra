/**
 * Stackra file contract:
 * Purpose: `ModerationQueueQuery`, `moderation.moderation_case.list`: the staff queue, most reported and longest
 *          waiting first, by state and item kind, a page at a time.
 * Boundary: staff only (`ModerationCasePermissions.read`, which members do not hold). Reporter ids are never in it.
 * Runtime: node
 * Governing contract: ADR 0294 (decisions 2, 16 and 21); STA-3547 (the staff moderation queue).
 */
import { Query, type QueryContext } from "@stackra/actions";
import { ActorKind, ApiArea, HttpMethod } from "@stackra/contracts";

import type { ModerationService } from "#core/services/moderation.service";
import { ModerationCasePermissions } from "#node/access/moderation-case.permissions";
import type { ModerationQueueInput } from "#node/schemas/moderation-queue-input.schema";
import { ModerationQueueView } from "#node/schemas/moderation-queue-view.schema";

/**
 * Lists the queue.
 *
 * @example
 * const { cases, next } = await pipeline.execute(ModerationQueueQuery, { limit: 50 }, { actor });
 */
export class ModerationQueueQuery extends Query({
  key: "moderation_case.list",
  permission: ModerationCasePermissions.read,
  area: ApiArea.Admin,
  actors: [ActorKind.User],
  endpoint: { method: HttpMethod.Get, path: "/admin/moderation/cases" },
}) {
  /** Reads the queue. */
  private readonly moderation: ModerationService;

  /**
   * @param moderation - reads the queue.
   */
  constructor(moderation: ModerationService) {
    super();
    this.moderation = moderation;
  }

  /** A page of the queue. */
  async handle(input: ModerationQueueInput, _ctx: QueryContext): Promise<ModerationQueueView> {
    const page = await this.moderation.queue({
      limit: input.limit,
      ...(input.status === undefined ? {} : { statuses: [input.status] }),
      ...(input.kind === undefined ? {} : { kind: input.kind }),
      ...(input.cursor === undefined ? {} : { cursor: input.cursor }),
    });
    return ModerationQueueView.create({
      cases: page.cases.map((each) => ({
        ...each,
        reasons: { ...each.reasons } as Record<string, number>,
      })),
      ...(page.next === undefined ? {} : { next: page.next }),
    });
  }
}

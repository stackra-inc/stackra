/**
 * Stackra file contract:
 * Purpose: `RequirementCase`, one row of the staff queue: a member's scope stuck on a requirement, why, since when,
 *          and the support conversation if one is open.
 * Boundary: data. Key `requirements.requirement_case`, table `requirements.requirement_cases`, public ids `rqc_…`. A
 *           platform row: `BelongsToTenantOrPlatform` with `tenantId` always null, written by
 *           `RequirementCaseService.sync` inside a platform call, so row-level security shows the queue to a platform
 *           call and to no member. It holds ids, a status and dates only: no answer, no message, no personal data.
 *           One row per scope and requirement; it is deleted when the requirement is no longer stuck.
 * Runtime: node
 * Governing contract: ADR 0294 (decisions 4, 11 and 20); ADR 0239; ADR 0323 (decision 3); STA-3735 ("Figentra staff
 *                     see a queue of members stuck on a requirement").
 */
import type { OptionalProps } from "@stackra/database";
import { HasPublicId, Index, Model, Timestamps } from "@stackra/model";
import { BelongsToTenantOrPlatform } from "@stackra/tenancy/node";
import { Str } from "@stackra/validation";

import type { RequirementStatus } from "#contracts/enums/requirement-status.enum";
import type { StuckReason } from "#contracts/enums/stuck-reason.enum";

/** One row per scope and requirement; the queue lists the oldest first. */
@Index(["scopeId", "requirementId"], { unique: true })
@Index(["reason", "since"])
// oxlint-disable-next-line typescript/no-unsafe-declaration-merging -- reason: merged with the [OptionalProps] augmentation below
export class RequirementCase extends Model.with(
  HasPublicId("rqc"),
  BelongsToTenantOrPlatform,
  Timestamps,
) {
  /** The member's scope (its public id). */
  @Str({ max: 64 })
  scopeId!: string;

  /** The catalogue id of the requirement. */
  @Str({ max: 64 })
  requirementId!: string;

  /** The open support conversation; null when none. */
  @Str({ max: 120 })
  supportConversationId: string | null = null;

  /** Where the member stands on it. */
  status!: RequirementStatus;

  /** Why it is in the queue. */
  reason!: StuckReason;

  /** Since when it has been stuck: the last activity, or when it began waiting on the store. */
  since!: Date;
}

// shortcut: written by hand until gen writes the entity files (STA-339).
/** Marks the `RequirementCase` fields the model fills itself (`[OptionalProps]`). */
// oxlint-disable-next-line typescript/no-unsafe-declaration-merging -- reason: the generated `[OptionalProps]` augmentation merges into the model, as gen's entity files do
export interface RequirementCase {
  /** The fields a create may leave out. */
  [OptionalProps]?: "id" | "tenantId" | "createdAt" | "updatedAt" | "supportConversationId";
}

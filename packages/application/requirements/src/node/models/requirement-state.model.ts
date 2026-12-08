/**
 * Stackra file contract:
 * Purpose: `RequirementState`, a scope's progress on one requirement of the Requirements Center: its status, the
 *          attested answer, the last automatic check and the support conversation.
 * Boundary: data and indexes. Key `requirements.requirement_state`, table `requirements.requirement_states`,
 *           public ids `rqs_…`. Owned through @stackra/tenancy's `BelongsToTenant`, so a scope reads and writes only its
 *           own rows (row-level security). One row per scope and requirement, created on the first change; a
 *           requirement with no row is not started. Fields move only through `RequirementStateService`, which writes
 *           an audit entry for every change and records the status event on the row (outbox on flush). The answer is
 *           business data the member typed (a D-U-N-S number, a legal name, a URL), not personal data.
 * Runtime: node
 * Governing contract: ADR 0294 (decisions 4, 6, 11, 20 and 27); ADR 0321 and 0323 d1; STA-3735.
 */
import type { OptionalProps } from "@stackra/database";
import { HasPublicId, Index, Model, Timestamps, Versioned } from "@stackra/model";
import { BelongsToTenant } from "@stackra/tenancy/node";
import { Str } from "@stackra/validation";

import { RequirementStatus } from "#contracts/enums/requirement-status.enum";

/** One live row per scope and requirement. */
@Index(["tenantId", "requirementId"], { unique: true })
@Index(["tenantId", "status"])
@Index(["status", "updatedAt"])
// oxlint-disable-next-line typescript/no-unsafe-declaration-merging -- reason: merged with the [OptionalProps] augmentation below
export class RequirementState extends Model.with(
  HasPublicId("rqs"),
  BelongsToTenant,
  Timestamps,
  Versioned,
) {
  /** The catalogue id of the requirement. */
  @Str({ max: 64 })
  requirementId!: string;

  /** The attested answer as recorded; null until attested. */
  @Str({ max: 500 })
  answer: string | null = null;

  /** The last automatic check's reason code; null before the first check. */
  @Str({ max: 64 })
  lastCheckCode: string | null = null;

  /** The support conversation opened about it; null when none. */
  @Str({ max: 120 })
  supportConversationId: string | null = null;

  /** The catalogue version the last change was made under. */
  @Str({ max: 120 })
  catalogueVersion!: string;

  /** Where the scope stands on it. */
  status: RequirementStatus = RequirementStatus.NotStarted;

  /** When the status last changed. */
  statusSince!: Date;

  /** When the member (or a check) last did something on it; reminders do not count. */
  activityAt!: Date;

  /** Whether the last automatic check passed; null before the first check. */
  lastCheckPassed: boolean | null = null;

  /** When the last automatic check ran; null before the first check. */
  lastCheckAt: Date | null = null;

  /** When the last Notify reminder went out; null when none. */
  remindedAt: Date | null = null;
}

// shortcut: the `[OptionalProps]` augmentation is written by hand so `create` may leave out what the traits and the
// initializers fill; remove it once gen writes the entity files (STA-339).
/** Marks the `RequirementState` fields the model fills itself (`[OptionalProps]`). */
// oxlint-disable-next-line typescript/no-unsafe-declaration-merging -- reason: the generated `[OptionalProps]` augmentation merges into the model, as gen's entity files do
export interface RequirementState {
  /** The fields a create may leave out. */
  [OptionalProps]?:
    | "id"
    | "tenantId"
    | "createdAt"
    | "updatedAt"
    | "version"
    | "status"
    | "answer"
    | "lastCheckPassed"
    | "lastCheckCode"
    | "lastCheckAt"
    | "supportConversationId"
    | "remindedAt";
}

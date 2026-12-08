/**
 * Stackra file contract:
 * Purpose: `RequirementAuditEntry`, one entry of a requirement's audit trail: what changed, from which status to which,
 *          the detail (the answer, the check code, the conversation id, the member's note), who did it and when.
 * Boundary: data. Key `requirements.requirement_audit_entry`, table `requirements.requirement_audit_entries`, public ids
 *           `rqa_…`. Owned through `BelongsToTenant` and `AppendOnly`: migration 0002 revokes `UPDATE` and the trait refuses
 *           updates and deletes in the ORM, so the trail is never rewritten. Written only by `RequirementStateService`. The actor is a public id
 *           (pseudonymous).
 * Runtime: node
 * Governing contract: ADR 0294 (decisions 4, 11 and 20); ADR 0134 (classification); STA-3735 ("with an audit trail").
 */
import { DataClassification } from "@stackra/contracts";
import type { OptionalProps } from "@stackra/database";
import { AppendOnly, HasPublicId, Index, Model } from "@stackra/model";
import { BelongsToTenant } from "@stackra/tenancy/node";
import { Classified, Str } from "@stackra/validation";

import type { RequirementAuditKind } from "#contracts/enums/requirement-audit-kind.enum";
import type { RequirementStatus } from "#contracts/enums/requirement-status.enum";

/** The history query reads a requirement's entries newest first. */
@Index(["tenantId", "requirementId", "at"])
// oxlint-disable-next-line typescript/no-unsafe-declaration-merging -- reason: merged with the [OptionalProps] augmentation below
export class RequirementAuditEntry extends Model.with(
  HasPublicId("rqa"),
  BelongsToTenant,
  AppendOnly,
) {
  /** The catalogue id of the requirement. */
  @Str({ max: 64 })
  requirementId!: string;

  /** The answer, check code, conversation id or note the change carried; null when none. */
  @Str({ max: 1000 })
  detail: string | null = null;

  /** The public id of the person, agent or job that made the change; pseudonymous. */
  @Classified(DataClassification.Pseudonymous)
  @Str({ max: 64 })
  actorId!: string;

  /** The catalogue version the change was made under. */
  @Str({ max: 120 })
  catalogueVersion!: string;

  /** What the entry records. */
  kind!: RequirementAuditKind;

  /** The status before the change; null when the status did not change. */
  fromStatus: RequirementStatus | null = null;

  /** The status after the change; null when the status did not change. */
  toStatus: RequirementStatus | null = null;

  /** When the change happened. */
  at!: Date;
}

// shortcut: written by hand until gen writes the entity files (STA-339).
/** Marks the `RequirementAuditEntry` fields the model fills itself (`[OptionalProps]`). */
// oxlint-disable-next-line typescript/no-unsafe-declaration-merging -- reason: the generated `[OptionalProps]` augmentation merges into the model, as gen's entity files do
export interface RequirementAuditEntry {
  /** Insert may leave out the minted id, the scope column and the nullable fields. */
  [OptionalProps]?: "id" | "tenantId" | "fromStatus" | "toStatus" | "detail";
}

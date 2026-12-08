/**
 * Stackra file contract:
 * Purpose: `ModerationCaseView`, one case as staff see it: the item, its state, its open reports by reason, the claim,
 *          the item's visibility and the last decision.
 * Boundary: a schema class over `MODERATION_CASE_SHAPE`; reporter ids are never in it.
 * Runtime: node
 * Governing contract: ADR 0294 (decisions 2 and 21); STA-3547.
 */
import { Field, Int, registerSchemas, Schema } from "@stackra/validation";
import { z } from "zod";

import type { ContentVisibility } from "#contracts/enums/content-visibility.enum";
import type { ModerationDecision } from "#contracts/enums/moderation-decision.enum";
import type { ModerationStatus } from "#contracts/enums/moderation-status.enum";
import type { ContentRef } from "#contracts/types/content-ref.type";
import { MODERATION_CASE_SHAPE } from "#node/constants/moderation-case-shape.constant";

/**
 * A queue case.
 *
 * @example
 * return ModerationCaseView.create({ ...moderationCase });
 */
export class ModerationCaseView extends Schema {
  /** The reported item. */
  // reason: the item is a package interface with no `X$`; its zod shape already holds its rules
  @Field(z.object({ kind: z.string(), id: z.string() }))
  target!: ContentRef;

  /** Open reports by reason. */
  // reason: a map of counts by reason code; its zod record already holds its rules
  @Field(z.record(z.string(), z.number().int().nonnegative()))
  reasons!: Record<string, number>;

  /** Its open reports. */
  @Int({ min: 0 })
  openReports!: number;

  /** Where it is in the queue. */
  status!: ModerationStatus;

  /** First reported (since it last opened). */
  firstReportedAt!: Date;

  /** When it was last reported. */
  lastReportedAt!: Date;

  /** Who works on it. */
  claimedBy?: string;

  /** When it was claimed. */
  claimedAt?: Date;

  /** The item's visibility. */
  visibility!: ContentVisibility;

  /** The last decision. */
  decision?: ModerationDecision;

  /** Who made it. */
  decidedBy?: string;

  /** When it was decided. */
  decidedAt?: Date;

  /** The staff note on it. */
  decisionNote?: string;
}

// shortcut: registered here until gen writes the package's #stackra/schemas registration (STA-339).
registerSchemas([[ModerationCaseView, MODERATION_CASE_SHAPE]]);

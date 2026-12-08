/**
 * Stackra file contract:
 * Purpose: `MODERATION_CASE_SHAPE`, the zod shape of one case as the queue query and the staff actions answer it.
 * Boundary: a constant only; shared by `ModerationCaseView` and `ModerationQueueView`. Reporter ids are not in it.
 * Runtime: node
 * Governing contract: STA-3547.
 */
import { Enum } from "@stackra/contracts";
import { z } from "zod";

import { ContentVisibility } from "#contracts/enums/content-visibility.enum";
import { ModerationDecision } from "#contracts/enums/moderation-decision.enum";
import { ModerationStatus } from "#contracts/enums/moderation-status.enum";

/** One case's shape. */
export const MODERATION_CASE_SHAPE = z.object({
  target: z.object({ kind: z.string(), id: z.string() }),
  status: z.enum(Enum.values(ModerationStatus)),
  openReports: z.number().int().nonnegative(),
  reasons: z.record(z.string(), z.number().int().nonnegative()),
  firstReportedAt: z.date(),
  lastReportedAt: z.date(),
  claimedBy: z.string().optional(),
  claimedAt: z.date().optional(),
  visibility: z.enum(Enum.values(ContentVisibility)),
  decision: z.enum(Enum.values(ModerationDecision)).optional(),
  decidedBy: z.string().optional(),
  decidedAt: z.date().optional(),
  decisionNote: z.string().optional(),
});

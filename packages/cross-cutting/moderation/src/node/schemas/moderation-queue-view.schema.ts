/**
 * Stackra file contract:
 * Purpose: `ModerationQueueView`, one page of the staff queue: the cases in queue order and the next cursor.
 * Boundary: a schema class; each case has `MODERATION_CASE_SHAPE`.
 * Runtime: node
 * Governing contract: ADR 0294 (decisions 2 and 21); STA-3547.
 */
import { Field, registerSchemas, Schema } from "@stackra/validation";
import { z } from "zod";

import type { ModerationCase } from "#contracts/types/moderation-case.type";
import { MODERATION_CASE_SHAPE } from "#node/constants/moderation-case-shape.constant";

/**
 * A queue page.
 *
 * @example
 * return ModerationQueueView.create({ ...(await this.moderation.queue(query)) });
 */
export class ModerationQueueView extends Schema {
  /** The cases, in queue order. */
  // reason: a case is a package interface with no `X$`; its zod shape already holds its rules
  @Field(z.array(MODERATION_CASE_SHAPE))
  cases!: ModerationCase[];

  /** The next page's cursor. */
  next?: string;
}

// shortcut: registered here until gen writes the package's #stackra/schemas registration (STA-339).
registerSchemas([
  [
    ModerationQueueView,
    z.object({ cases: z.array(MODERATION_CASE_SHAPE), next: z.string().optional() }),
  ],
]);

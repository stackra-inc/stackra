/**
 * Stackra file contract:
 * Purpose: `ModerationQueueInput`, the input of `moderation.moderation_case.list`: an optional state, an optional item
 *          kind, the page size and the cursor.
 * Boundary: a schema class; with no state, the queue shows open and in-review cases.
 * Runtime: node
 * Governing contract: ADR 0294 (decisions 2 and 21); STA-3547.
 */
import { Enum } from "@stackra/contracts";
import { Int, registerSchemas, Schema } from "@stackra/validation";
import { z } from "zod";

import { ModerationStatus } from "#contracts/enums/moderation-status.enum";
import { CONTENT_KIND_PATTERN } from "#node/constants/content-kind-pattern.constant";

/**
 * A queue page request.
 *
 * @example
 * ModerationQueueInput.create({ status: ModerationStatus.Open, limit: 50 });
 */
export class ModerationQueueInput extends Schema {
  /** At most this many. */
  @Int({
    min: 1,
    max: 100,
  })
  limit = 25;

  /** Only cases in this state. */
  status?: ModerationStatus;

  /** Only items of this kind. */
  kind?: string;

  /** The page cursor. */
  cursor?: string;
}

// shortcut: registered here until gen writes the package's #stackra/schemas registration (STA-339).
registerSchemas([
  [
    ModerationQueueInput,
    z.object({
      status: z.enum(Enum.values(ModerationStatus)).optional(),
      kind: z.string().regex(CONTENT_KIND_PATTERN).optional(),
      limit: z.number().int().min(1).max(100).default(25),
      cursor: z.string().max(64).optional(),
    }),
  ],
]);

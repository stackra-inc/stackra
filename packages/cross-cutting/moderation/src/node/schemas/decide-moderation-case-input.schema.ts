/**
 * Stackra file contract:
 * Purpose: `DecideModerationCaseInput`, the input of `moderation.moderation_case.decide`: the item, the decision and
 *          an optional note kept on the case.
 * Boundary: a schema class; the note is at most 1000 characters. The deciding staff member is the caller.
 * Runtime: node
 * Governing contract: ADR 0294 (decisions 2 and 21); STA-3547.
 */
import { Enum } from "@stackra/contracts";
import { registerSchemas, Schema } from "@stackra/validation";
import { z } from "zod";

import { ModerationDecision } from "#contracts/enums/moderation-decision.enum";
import { CONTENT_KIND_PATTERN } from "#node/constants/content-kind-pattern.constant";

/**
 * A staff decision.
 *
 * @example
 * DecideModerationCaseInput.create({ kind: "photo", id: "pho_1", decision: ModerationDecision.Hide });
 */
export class DecideModerationCaseInput extends Schema {
  /** The item's kind. */
  kind!: string;

  /** The item's public id. */
  id!: string;

  /** What staff decide. */
  decision!: ModerationDecision;

  /** Why, in the staff member's words. */
  note?: string;
}

// shortcut: registered here until gen writes the package's #stackra/schemas registration (STA-339).
registerSchemas([
  [
    DecideModerationCaseInput,
    z.object({
      kind: z.string().regex(CONTENT_KIND_PATTERN),
      id: z.string().min(1).max(128),
      decision: z.enum(Enum.values(ModerationDecision)),
      note: z.string().max(1000).optional(),
    }),
  ],
]);

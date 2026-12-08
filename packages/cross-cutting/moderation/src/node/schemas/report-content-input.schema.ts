/**
 * Stackra file contract:
 * Purpose: `ReportContentInput`, the input of `moderation.content_report.create`: the item (kind and id), the reason
 *          and an optional note.
 * Boundary: a schema class; the note is at most 1000 characters. The reporter is the caller, never an input.
 * Runtime: node
 * Governing contract: ADR 0294 (decisions 2 and 21); STA-3547.
 */
import { Enum } from "@stackra/contracts";
import { registerSchemas, Schema } from "@stackra/validation";
import { z } from "zod";

import { ReportReason } from "#contracts/enums/report-reason.enum";
import { CONTENT_KIND_PATTERN } from "#node/constants/content-kind-pattern.constant";

/**
 * A member's report.
 *
 * @example
 * ReportContentInput.create({ kind: "photo", id: "pho_1", reason: ReportReason.Spam });
 */
export class ReportContentInput extends Schema {
  /** The item's kind. */
  kind!: string;

  /** The item's public id. */
  id!: string;

  /** Why it is reported. */
  reason!: ReportReason;

  /** The member's own words. */
  note?: string;
}

// shortcut: registered here until gen writes the package's #stackra/schemas registration (STA-339).
registerSchemas([
  [
    ReportContentInput,
    z.object({
      kind: z.string().regex(CONTENT_KIND_PATTERN),
      id: z.string().min(1).max(128),
      reason: z.enum(Enum.values(ReportReason)),
      note: z.string().max(1000).optional(),
    }),
  ],
]);

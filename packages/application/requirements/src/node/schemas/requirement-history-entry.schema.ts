/**
 * Stackra file contract:
 * Purpose: `RequirementHistoryEntry`, one audit entry as `requirements.requirement.history@1` returns it: what changed,
 *          the statuses, the detail, who and when.
 * Boundary: a shape class in its own file, an item of `RequirementHistory.entries`. It registers its schema when the
 *           module loads (STA-339 replaces the registration).
 * Runtime: node
 * Governing contract: ADR 0294 (decisions 4, 13 and 26); ADR 0305 (one declaration per file); STA-3735.
 */
import { Enum } from "@stackra/contracts";
import { registerSchemas, Schema } from "@stackra/validation";
import { z } from "zod";

import { RequirementAuditKind } from "#contracts/enums/requirement-audit-kind.enum";
import { RequirementStatus } from "#contracts/enums/requirement-status.enum";

/**
 * One row of the drawer's history.
 *
 * @example
 * RequirementHistoryEntry.create({ kind: "started", fromStatus: "not_started", toStatus: "in_progress", detail: null, actorId, at, catalogueVersion });
 */
export class RequirementHistoryEntry extends Schema {
  /** What the entry records. */
  kind!: RequirementAuditKind;

  /** The status before; null when the status did not change. */
  fromStatus!: RequirementStatus | null;

  /** The status after; null when the status did not change. */
  toStatus!: RequirementStatus | null;

  /** The answer, check code, conversation id or note; null when none. */
  detail!: string | null;

  /** Who made the change (a public id). */
  actorId!: string;

  /** When (ISO 8601). */
  at!: string;

  /** The catalogue version of the change. */
  catalogueVersion!: string;
}

// shortcut: registered here until gen writes the package's #stackra/schemas registration (STA-339).
registerSchemas([
  [
    RequirementHistoryEntry,
    z.object({
      kind: z.enum(Enum.values(RequirementAuditKind)),
      fromStatus: z.enum(Enum.values(RequirementStatus)).nullable(),
      toStatus: z.enum(Enum.values(RequirementStatus)).nullable(),
      detail: z.string().nullable(),
      actorId: z.string(),
      at: z.string(),
      catalogueVersion: z.string(),
    }),
  ],
]);

/**
 * Stackra file contract:
 * Purpose: `DECISION_REQUEST_SCHEMA`, the zod schema of one decision put to the person: its kind, the single-use
 *          token the press answers with, when it expires, an optional preview, and whether the action can be undone.
 * Boundary: a zod constant. The token is the run approval id of `RunApprovalRecord`, bound on the server to a hash of
 *           the tool, the arguments and the preview, single use, valid 900 seconds by default (ADR 0538 decision 24;
 *           `tools.approvals.ttlSeconds`). Decisions reach the client only in the run's `state`, never in a chunk,
 *           so a replay cannot add one twice.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 23 and 24).
 */
import { Enum } from "@stackra/contracts";
import { z } from "zod";

import { DECISION_PREVIEW_SCHEMA } from "#contracts/wire/decision-preview-schema.constant";
import { DecisionKind } from "#contracts/wire/decision-kind.enum";
import { WIRE_ID_SCHEMA } from "#contracts/wire/wire-id-schema.constant";

/** One decision put to the person. */
export const DECISION_REQUEST_SCHEMA = z.strictObject({
  kind: z.enum(Enum.values(DecisionKind) as [DecisionKind, ...DecisionKind[]]),
  token: WIRE_ID_SCHEMA,
  expiresAt: z.iso.datetime({ offset: true }),
  preview: DECISION_PREVIEW_SCHEMA.exactOptional(),
  undoable: z.boolean(),
});

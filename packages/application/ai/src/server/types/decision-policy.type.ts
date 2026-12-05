/**
 * Stackra file contract:
 * Purpose: `DecisionPolicy`, the host's answers the decision service asks for when a run parks on an approval: who
 *          must approve the tool (a named approver, not the asker), the card's preview, and whether the action can be
 *          undone.
 * Boundary: a type only; every answer is data the host reads from its configuration (risk floors, market packs), never
 *           a rule written here. With none bound, the asker approves, there is no preview, and nothing is undoable.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 23 and 24); the configuration-not-code rule.
 */
import type { Json } from "@stackra/contracts";

import type { RunRecord } from "#contracts/types/run-record.type";
import type { DecisionPreview } from "#contracts/wire/decision-preview.type";

/** The host's answers about a parked tool call. */
export interface DecisionPolicy {
  /** The principal ids who may approve `tool` instead of the asker; none (or empty) when the asker approves. */
  readonly approversOf?: (tool: string, run: RunRecord) => readonly string[] | undefined;

  /** The card's preview of the call, shown to the person and bound into the token. */
  readonly preview?: (tool: string, input: Json) => DecisionPreview | undefined;

  /** Whether the call can be undone after it runs. */
  readonly undoable?: (tool: string) => boolean;
}

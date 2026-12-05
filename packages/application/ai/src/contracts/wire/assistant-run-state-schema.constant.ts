/**
 * Stackra file contract:
 * Purpose: `ASSISTANT_RUN_STATE_SCHEMA`, the zod schema of the run state a `state` server message carries: the run's
 *          id, its `RunStatus` (queued, running, waiting for an approval or a client tool, completed, failed) and the
 *          decisions it waits on (at most 200).
 * Boundary: a zod constant. The server sends a `state` whenever a run's status changes; the client's state machine
 *           reads it, and `useChat` never does (ADR 0538 decision 15: the kit client owns widget state). The status
 *           vocabulary is the runtime's own `RunStatus`, not a second list.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 11, 15 and 23); ADR 0100 (decision 10).
 */
import { Enum } from "@stackra/contracts";
import { z } from "zod";

import { RunStatus } from "#contracts/enums/run-status.enum";
import { ASSISTANT_WIRE_LIMITS } from "#contracts/wire/assistant-wire-limits.constant";
import { DECISION_REQUEST_SCHEMA } from "#contracts/wire/decision-request-schema.constant";
import { WIRE_ID_SCHEMA } from "#contracts/wire/wire-id-schema.constant";

/** A run's state on the wire. */
export const ASSISTANT_RUN_STATE_SCHEMA = z.strictObject({
  runId: WIRE_ID_SCHEMA,
  status: z.enum(Enum.values(RunStatus) as [RunStatus, ...RunStatus[]]),
  decisions: z.array(DECISION_REQUEST_SCHEMA).max(ASSISTANT_WIRE_LIMITS.decisions),
});

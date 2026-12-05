/**
 * Stackra file contract:
 * Purpose: `ASSISTANT_SERVER_MESSAGE_SCHEMA`, the zod schema of every message the server sends on the assistant
 *          envelope: `ready` (the thread it opened, first after each `hello`), `chunk` (one UI message stream chunk
 *          of a run), `state` (a run's state), `refused` (a refusal code and the message it answers) and `pong`.
 * Boundary: a zod constant, a union discriminated by `type`. `chunk` and `state` carry `seq`, an integer that rises by
 *           one per message across every run of the thread and never restarts (ADR 0538 decision 12); each carries
 *           its `runId` instead. `ready`, `refused` and `pong` carry no `seq` and are never replayed. `ready` names a
 *           new thread, so a client that opened one with `threadId: null` resumes it by id after a drop. `refused`
 *           carries `ref` (the `clientId`, decision token or ask id it answers) when it answers one message. The client drops a
 *           message that fails this schema and never applies one whose `seq` is not above the last it applied.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 10, 11 and 12).
 */
import { Enum } from "@stackra/contracts";
import { z } from "zod";

import { ASSISTANT_CHUNK_SCHEMA } from "#contracts/wire/assistant-chunk-schema.constant";
import { AssistantRefusal } from "#contracts/wire/assistant-refusal.enum";
import { ASSISTANT_RUN_STATE_SCHEMA } from "#contracts/wire/assistant-run-state-schema.constant";
import { WIRE_ID_SCHEMA } from "#contracts/wire/wire-id-schema.constant";

/** A thread sequence number: the first message of a thread is 1. */
const SEQ = z.number().int().min(1);

/** Every server message. */
export const ASSISTANT_SERVER_MESSAGE_SCHEMA = z.discriminatedUnion("type", [
  z.strictObject({ type: z.literal("ready"), threadId: WIRE_ID_SCHEMA }),
  z.strictObject({
    type: z.literal("chunk"),
    seq: SEQ,
    runId: WIRE_ID_SCHEMA,
    chunk: ASSISTANT_CHUNK_SCHEMA,
  }),
  z.strictObject({ type: z.literal("state"), seq: SEQ, state: ASSISTANT_RUN_STATE_SCHEMA }),
  z.strictObject({
    type: z.literal("refused"),
    code: z.enum(Enum.values(AssistantRefusal) as [AssistantRefusal, ...AssistantRefusal[]]),
    ref: WIRE_ID_SCHEMA.exactOptional(),
  }),
  z.strictObject({ type: z.literal("pong") }),
]);

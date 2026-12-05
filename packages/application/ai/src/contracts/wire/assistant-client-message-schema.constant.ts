/**
 * Stackra file contract:
 * Purpose: `ASSISTANT_CLIENT_MESSAGE_SCHEMA`, the zod schema of every message a client sends on the assistant
 *          envelope: `hello` (open or resume a thread after a `seq`), `send` (a turn), `decide` (approve, change or
 *          reject a decision), `reply` (answer an ask), `stop` and `ping`.
 * Boundary: a zod constant, a union discriminated by `type`. The client checks each message before it writes it and
 *           the server checks it again on arrival. Tenant, scope and person come from the session, never from a
 *           message (the approved kit plan, section 4.3, rule 1), so no message carries them. `change` must carry its
 *           note: the edit request the model sees, and a note is never blank. `hello` may carry a short-lived,
 *           single-use sign-in `ticket`, so a token never sits in the socket URL (proxies log URLs): the host mints it
 *           from its own endpoint, it lives at most 60 seconds, is bound to one person and one thread, and the server
 *           accepts it once. `history: true` asks for the thread's turns before the replay (a reload, a reset).
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 11, 12, 17, 18 and 23).
 */
import { Enum } from "@stackra/contracts";
import { z } from "zod";

import { PAGE_CONTEXT_V1_SCHEMA } from "#contracts/page-context/page-context-v1-schema.constant";
import { ASK_REPLY_SCHEMA } from "#contracts/wire/ask-reply-schema.constant";
import { AssistantMode } from "#contracts/wire/assistant-mode.enum";
import { ASSISTANT_WIRE_LIMITS } from "#contracts/wire/assistant-wire-limits.constant";
import { ATTACHMENT_REF_SCHEMA } from "#contracts/wire/attachment-ref-schema.constant";
import { DecisionChoice } from "#contracts/wire/decision-choice.enum";
import { WIRE_ID_SCHEMA } from "#contracts/wire/wire-id-schema.constant";

/** `hello`: open a thread (`threadId: null` for a new one), or resume it after the last applied `seq`. */
const HELLO = z.strictObject({
  type: z.literal("hello"),
  threadId: WIRE_ID_SCHEMA.nullable(),
  after: z.number().int().min(0).exactOptional(),
  pageContext: PAGE_CONTEXT_V1_SCHEMA.exactOptional(),
  ticket: z.string().min(1).max(ASSISTANT_WIRE_LIMITS.ticketLength).exactOptional(),
  history: z.literal(true).exactOptional(),
});

/** `send`: one turn; `clientId` lets the server drop a repeated send. */
const SEND = z.strictObject({
  type: z.literal("send"),
  clientId: WIRE_ID_SCHEMA,
  text: z.string().min(1).max(ASSISTANT_WIRE_LIMITS.textLength),
  attachments: z.array(ATTACHMENT_REF_SCHEMA).max(ASSISTANT_WIRE_LIMITS.attachments),
  mode: z.enum(Enum.values(AssistantMode) as [AssistantMode, ...AssistantMode[]]),
});

/** `decide`: the press on a decision card. */
const DECIDE = z
  .strictObject({
    type: z.literal("decide"),
    token: WIRE_ID_SCHEMA,
    decision: z.enum(Enum.values(DecisionChoice) as [DecisionChoice, ...DecisionChoice[]]),
    note: z.string().max(ASSISTANT_WIRE_LIMITS.noteLength).regex(/\S/).exactOptional(),
  })
  .refine((decide) => decide.decision !== DecisionChoice.Change || decide.note !== undefined, {
    path: ["note"],
    message: "a change carries its edit request as the note",
  });

/** `reply`: the answer to an ask (`AskReply`), checked by the reply's own schema so its one-form rule is not repeated. */
const REPLY = z
  .strictObject({ type: z.literal("reply"), ...ASK_REPLY_SCHEMA.shape })
  .superRefine(({ type: _type, ...reply }, context) => {
    const parsed = ASK_REPLY_SCHEMA.safeParse(reply);
    if (!parsed.success)
      for (const issue of parsed.error.issues)
        context.addIssue({ code: "custom", path: issue.path, message: issue.message });
  });

/** Every client message. */
export const ASSISTANT_CLIENT_MESSAGE_SCHEMA = z.union([
  HELLO,
  SEND,
  DECIDE,
  REPLY,
  z.strictObject({ type: z.literal("stop") }),
  z.strictObject({ type: z.literal("ping") }),
]);

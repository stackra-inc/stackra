/**
 * Stackra file contract:
 * Purpose: `ASK_PART_SCHEMA`, the zod schema of the data of one `data-ask` part: a question back to the person
 *          (`ask_user`), with its id, the question, its answer form, its options and whether it may be skipped.
 * Boundary: a zod constant. `single` and `multiple` need 2 to 6 options with unique values; `yes_no` and `text` take
 *           none; `max` only fits `multiple`. The reply is the `reply` client message (`AskReply`). How many asks a
 *           turn may make is configuration (`tools.askUser.maxPerTurn`), checked by the server.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 10, 11 and 18); the approved kit plan, section 8.1.
 */
import { Enum } from "@stackra/contracts";
import { z } from "zod";

import { AskMode } from "#contracts/wire/ask-mode.enum";
import { ASSISTANT_WIRE_LIMITS } from "#contracts/wire/assistant-wire-limits.constant";
import { WIRE_ID_SCHEMA } from "#contracts/wire/wire-id-schema.constant";

/** The forms that carry options. */
const WITH_OPTIONS: ReadonlySet<string> = new Set([AskMode.Single, AskMode.Multiple]);

/** The data of a `data-ask` part. */
export const ASK_PART_SCHEMA = z
  .strictObject({
    askId: WIRE_ID_SCHEMA,
    question: z.string().min(1).max(ASSISTANT_WIRE_LIMITS.askQuestionLength),
    mode: z.enum(Enum.values(AskMode) as [AskMode, ...AskMode[]]),
    options: z
      .array(
        z.strictObject({ value: z.string().min(1).max(200), label: z.string().min(1).max(80) }),
      )
      .min(ASSISTANT_WIRE_LIMITS.askOptions.min)
      .max(ASSISTANT_WIRE_LIMITS.askOptions.max)
      .exactOptional(),
    max: z.number().int().min(1).max(ASSISTANT_WIRE_LIMITS.askOptions.max).exactOptional(),
    skippable: z.boolean().exactOptional(),
  })
  .superRefine((ask, context) => {
    const needsOptions = WITH_OPTIONS.has(ask.mode);
    if (needsOptions !== (ask.options !== undefined))
      context.addIssue({
        code: "custom",
        path: ["options"],
        message: needsOptions ? "this mode needs options" : "this mode takes no options",
      });
    if (ask.max !== undefined && ask.mode !== AskMode.Multiple)
      context.addIssue({ code: "custom", path: ["max"], message: "max fits a multiple ask only" });
    const values = (ask.options ?? []).map((option) => option.value);
    if (new Set(values).size !== values.length)
      context.addIssue({ code: "custom", path: ["options"], message: "option values repeat" });
  });

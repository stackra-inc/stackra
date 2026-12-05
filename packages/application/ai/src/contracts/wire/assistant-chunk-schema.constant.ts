/**
 * Stackra file contract:
 * Purpose: `ASSISTANT_CHUNK_SCHEMA`, the zod schema of the UI message stream chunk a `chunk` server message carries:
 *          a chunk whose `type` the kit accepts (`assistantPartTypeOf` is not `undefined`), and, for the kit's four
 *          data parts, `data` that its own part schema accepts.
 * Boundary: a zod constant. Loose for every chunk but the data parts: the AI SDK owns the shape of its own chunks, and
 *           the kit pins only their type names (ADR 0538 decision 10); the data parts are the kit's, so they are
 *           checked in full. Any other `data-<name>` chunk is refused: product data travels inside `data-blocks`.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 10, 11 and 22).
 */
import { z } from "zod";

import { ASK_PART_SCHEMA } from "#contracts/wire/ask-part-schema.constant";
import { assistantPartTypeOf } from "#contracts/wire/assistant-part-type-of.function";
import { BLOCKS_PART_SCHEMA } from "#contracts/wire/blocks-part-schema.constant";
import { RUN_EVENT_PART_SCHEMA } from "#contracts/wire/run-event-part-schema.constant";
import { SCOPE_PART_SCHEMA } from "#contracts/wire/scope-part-schema.constant";

/** The kit's data parts, each to the schema of its `data`. */
const DATA_SCHEMAS: Readonly<Record<string, z.ZodType>> = {
  "data-blocks": BLOCKS_PART_SCHEMA,
  "data-ask": ASK_PART_SCHEMA,
  "data-scope": SCOPE_PART_SCHEMA,
  "data-run-event": RUN_EVENT_PART_SCHEMA,
};

/** One accepted UI message stream chunk. */
export const ASSISTANT_CHUNK_SCHEMA = z
  .looseObject({ type: z.string().min(1).max(200) })
  .superRefine((chunk, context) => {
    if (assistantPartTypeOf(chunk.type) === undefined) {
      context.addIssue({ code: "custom", path: ["type"], message: "chunk type not accepted" });
      return;
    }
    const schema = DATA_SCHEMAS[chunk.type];
    if (schema === undefined) return;
    const parsed = schema.safeParse(chunk["data"]);
    if (!parsed.success)
      for (const issue of parsed.error.issues)
        context.addIssue({ code: "custom", path: ["data", ...issue.path], message: issue.message });
  });

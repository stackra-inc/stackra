/**
 * Stackra file contract:
 * Purpose: `ASSISTANT_CHUNK_SCHEMA`, the zod schema of the UI message stream chunk a `chunk` server message carries:
 *          a chunk whose `type` the kit accepts (`assistantPartTypeOf` is not `undefined`), and, for the kit's four
 *          data parts, `data` that its own part schema accepts.
 * Boundary: a zod constant. The AI SDK owns the shape of its own chunks, so the kit checks the fields a person sees or
 *           a link opens: a `source-url` URL must be `https:` or a relative path, and a `file` may also be a
 *           `store:<key>` reference into the product's storage (never `javascript:`, `data:` or `//host`); a text delta
 *           and an error text keep to their wire bounds (the client cuts a long error text for display). The kit's data parts are checked in full.
 *           An old `data-tamo-<kind>` part is read for one minor as a JSON object (decision 22); any other `data-<name>`
 *           chunk is refused: product data travels inside `data-blocks`.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 10, 11 and 22).
 */
import { z } from "zod";

import { isAppPath } from "#contracts/functions/is-app-path.function";
import { isHttpsLink } from "#contracts/functions/is-https-link.function";

import { ASK_PART_SCHEMA } from "#contracts/wire/ask-part-schema.constant";
import { assistantPartTypeOf } from "#contracts/wire/assistant-part-type-of.function";
import { ASSISTANT_WIRE_LIMITS } from "#contracts/wire/assistant-wire-limits.constant";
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

/** A reference into the product's own storage (`store:<key>`). */
const STORE_REF = /^store:[\w./-]+$/;

/**
 * A link a person may open: `https:`, or a path on the app's own origin, checked after backslashes become slashes (so
 * never `//host` or `/\host`, never `data:` or `javascript:`).
 */
const SAFE_URL = z.string().refine((url) => isHttpsLink(url) || isAppPath(url));

/** A file's address: a safe link, or a reference into the product's own storage. */
const FILE_URL = z
  .string()
  .refine((url) => isHttpsLink(url) || isAppPath(url) || STORE_REF.test(url));

/** Fields with a bound, by chunk type: the field and its check. */
const FIELD_CHECKS: Readonly<Record<string, readonly (readonly [string, z.ZodType])[]>> = {
  "source-url": [["url", SAFE_URL]],
  file: [["url", FILE_URL]],
  "text-delta": [["delta", z.string().max(ASSISTANT_WIRE_LIMITS.deltaLength)]],
  "reasoning-delta": [["delta", z.string().max(ASSISTANT_WIRE_LIMITS.deltaLength)]],
  error: [["errorText", z.string().max(ASSISTANT_WIRE_LIMITS.errorTextLength)]],
};

/** One accepted UI message stream chunk. */
export const ASSISTANT_CHUNK_SCHEMA = z
  .looseObject({ type: z.string().min(1).max(200) })
  .superRefine((chunk, context) => {
    const family = assistantPartTypeOf(chunk.type);
    if (family === undefined) {
      context.addIssue({ code: "custom", path: ["type"], message: "chunk type not accepted" });
      return;
    }
    for (const [field, check] of FIELD_CHECKS[chunk.type] ?? [])
      if (!check.safeParse(chunk[field]).success)
        context.addIssue({ code: "custom", path: [field], message: "field refused" });
    const schema = family === "legacy" ? z.record(z.string(), z.json()) : DATA_SCHEMAS[chunk.type];
    if (schema === undefined) return;
    const parsed = schema.safeParse(chunk["data"]);
    if (!parsed.success)
      for (const issue of parsed.error.issues)
        context.addIssue({ code: "custom", path: ["data", ...issue.path], message: issue.message });
  });

/**
 * Stackra file contract:
 * Purpose: `RUN_EVENT_PART_SCHEMA`, the zod schema of the data of one `data-run-event` part: the run's id, the
 *          event's snake_case `kind`, when it happened, and its small JSON `data`.
 * Boundary: a zod constant. The kit keeps the event open by `kind`: a product (Agentic's 17 run events) owns the kinds
 *           and their data, and its reducer reads them later (ADR 0538 decision 15). `data` carries ids, counts and
 *           codes, never a prompt, a file body or a path.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 10 and 15); the approved kit plan, section 8.1.
 */
import { z } from "zod";

import { WIRE_ID_SCHEMA } from "#contracts/wire/wire-id-schema.constant";

/** The data of a `data-run-event` part. */
export const RUN_EVENT_PART_SCHEMA = z.strictObject({
  runId: WIRE_ID_SCHEMA,
  kind: z
    .string()
    .max(64)
    .regex(/^[a-z][a-z0-9_]*$/),
  at: z.iso.datetime({ offset: true }),
  data: z.record(z.string(), z.json()).exactOptional(),
});

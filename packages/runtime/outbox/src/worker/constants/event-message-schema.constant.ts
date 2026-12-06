/**
 * Stackra file contract:
 * Purpose: `EVENT_MESSAGE_SCHEMA`, the zod schema an integration event message from Cloudflare Queues is read through
 *          before its receipt: the broker message `{ id, body }` whose body is an `EventEnvelope` (`id`, wire `type`,
 *          `occurredAt`, `meta`, `data`, and a `scope` when the event has one), as the broker event publisher sent it.
 * Boundary: a schema only; it checks the envelope's frame and keeps `meta` and `data` as they came, since
 *           `InboxService.receive` checks the data against its event's schema itself. A message that fails it is a
 *           poison message: `consumeEventBatch` reports and acknowledges it instead of retrying it forever. Internal to
 *           this package.
 * Runtime: worker
 * Governing contract: ADR 0542 (decision 4); ADR 0141 (decision 2: the envelope); ADR 0160 (read through zod).
 */
import { z } from "zod";

/** One integration event message. */
export const EVENT_MESSAGE_SCHEMA = z.object({
  id: z.string().min(1),
  body: z.object({
    id: z.string().min(1),
    type: z.string().min(1),
    occurredAt: z.string().min(1),
    scope: z.object({ id: z.string().min(1), path: z.string().min(1) }).optional(),
    meta: z.record(z.string(), z.unknown()),
    data: z.unknown(),
  }),
});

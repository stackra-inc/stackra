/**
 * Stackra file contract:
 * Purpose: `EVENT_MESSAGE_SCHEMA`, the zod schema an integration event message from Cloudflare Queues is read through
 *          before its receipt: the broker message `{ id, body }` whose body is an `EventEnvelope` (`id`, wire `type`,
 *          `occurredAt`, `meta`, `data`, a `scope` when the event has one, and the publishing relay's `producer` stamp
 *          when it names one), as the broker event publisher sent it.
 * Boundary: a schema only; it checks the envelope's frame and keeps `meta` and `data` as they came, since
 *           `InboxService.receive` checks the data against its event's schema itself. It keeps the `producer` stamp,
 *           which zod would otherwise strip, because `InboxService.receiveFromTopic` takes the queue's owner as the
 *           verified producer only when that stamp names it too (STA-1792); the stamp alone proves nothing and the
 *           inbox never hands it to a listener. A message that fails it is a
 *           poison message: `consumeEventBatch` reports and acknowledges it instead of retrying it forever. Internal to
 *           this package.
 * Runtime: worker
 * Governing contract: ADR 0542 (decision 4); ADR 0141 (decision 2: the envelope); ADR 0160 (read through zod); ADR
 *                     0511 (decision 11: the verified producer).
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
    // the publishing relay's stamp; compared with the queue's owner, never trusted on its own (STA-1792)
    producer: z.string().min(1).optional(),
    data: z.unknown(),
  }),
});

/**
 * Stackra file contract:
 * Purpose: Stand-in barrel: the `./worker` entry of @stackra/outbox (ADR 0542): the integration event batch consumer,
 *          the one-pass outbox relay a Cron Trigger runs and the structural batch type, until `stackra gen` writes the
 *          entry barrels (STA-339).
 * Boundary: names each re-export and declares nothing. Imports `.` and `./contracts` through their aliases, and the
 *           inbox and relay services of `./node`, which import nothing workerd cannot load (audited for ADR 0542); none
 *           of them imports it.
 * Runtime: worker
 * Governing contract: ADR 0294 (decision 15); ADR 0127 2026-10-24 note (`./worker` entry); ADR 0542.
 */
export { consumeEventBatch } from "#worker/functions/consume-event-batch.function";
export { relayOutbox } from "#worker/functions/relay-outbox.function";
export type { EventMessageBatch } from "#worker/types/event-message-batch.type";

/**
 * Stackra file contract:
 * Purpose: `EVENT_NAMES`, the integration events this process can write and read, both ways: the wire name of each
 *          class for the writers, and the class of each wire name for the inbox that rebuilds a received event. When one
 *          process hosts a producer and a consumer of the same event (members of one host app in one image, STA-3273),
 *          the consumer's generated mirror (`eventRef`, from `#stackra/clients/<service>`) shares the producer's wire
 *          name: it is kept in `mirrors`, so the inbox rebuilds it too and the consumer's listeners hear the event.
 * Boundary: process-wide: written by `registerEventNames` (gen's entry, with the locked wire names) and by the outbox's
 *           `eventName` for a class written before any registration (with its written name), read by the outbox's
 *           writers and inbox. Lives here, below @stackra/actions, so a package below the outbox registers its
 *           integration events without a package cycle (STA-1387); @stackra/outbox re-exports it.
 * Runtime: isomorphic
 * Governing contract: ADR 0141 (2026-10-23 note: gen adds the module key and the version); ADR 0294 (decisions 20 and
 *                     22: locked identities); STA-1387.
 */
import type { AnyClass } from "@stackra/container";

import type { Event } from "#core/bases/event.base";

/** The registered integration events. */
export const EVENT_NAMES = Object.freeze({
  /** Wire name to event class. */
  byName: new Map<string, AnyClass<Event>>(),

  /** Event class to wire name. */
  names: new Map<AnyClass<Event>, string>(),

  /** Wire name to the consumed mirrors that share it with the class in `byName` (one process, both members). */
  mirrors: new Map<string, AnyClass<Event>[]>(),
});

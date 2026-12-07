/**
 * Stackra file contract:
 * Purpose: `NOTIFIER_PORT`, the `Notifier` port of `@stackra/notifications` that every generated notification
 *          listener injects and calls (`notify(notification, event)`); config `notifications.driver` picks its driver
 *          (STA-3602).
 * Boundary: a class reference only; the wiring reaches the port through it, so the package's driver table is written
 *           for a member whose own classes never inject it.
 * Runtime: isomorphic
 * Governing contract: ADR 0223 (as amended by ADR 0294); ADR 0266 (config picks the driver); ADR 0145 (ports are
 *                     classes).
 */
import type { ClassRef } from "#core/types/class-ref.type";

/** The port a generated notification listener sends through. */
export const NOTIFIER_PORT: ClassRef = Object.freeze({
  name: "Notifier",
  from: "@stackra/notifications",
});

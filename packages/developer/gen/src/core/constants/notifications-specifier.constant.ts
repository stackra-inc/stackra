/**
 * Stackra file contract:
 * Purpose: `NOTIFICATIONS_SPECIFIER`, the import specifier of the member's generated notification listeners
 *          (`#stackra/notifications`, `.stackra/gen/notifications.ts`): one `<Name>Listener` per notification with an
 *          event trigger, which the wiring binds and the registrations subscribe (STA-3602).
 * Boundary: one spelling, read by `notificationListeners` (the listeners' import path) and the generator's file list.
 * Runtime: isomorphic
 * Governing contract: ADR 0261 (generated `#stackra` modules); ADR 0223 (as amended by ADR 0294: gen writes the
 *                     notification's listener).
 */

/** The specifier the wiring and the registrations import the generated notification listeners from. */
export const NOTIFICATIONS_SPECIFIER = "#stackra/notifications";

/**
 * Stackra file contract:
 * Purpose: Stand-in barrel: the `./node` entry of @stackra/notifications (`NotificationsNotifierDriver`, the
 *          `notifications` Notifier driver the template's wiring imports, its built-in targets
 *          `MESSAGES_NOTIFIER_TARGET` and `DELIVERY_NOTIFIER_TARGET`, the `NotifierTarget`, `NotifierMessage` and
 *          `NotifierAddressMessage` types a host's own target is written with, and `registerNotificationMails`, which
 *          gen's registration calls), and `PostgresSuppressionListDriver`, the `postgres`
 *          `SuppressionList` over the `notifications.suppressions` table (STA-3543; its migration is found by its path,
 *          as every migration is, so it is not re-exported), until `stackra gen` writes the entry barrels (STA-339).
 * Boundary: names each re-export and declares nothing. Server only: the driver queues through `@stackra/clients` and
 *           renders the `.mail.tsx` bodies with `react-dom/server`, so `react` and `react-dom` are required here. The
 *           client and the descriptor of the notifications service stay internal.
 * Runtime: node
 * Governing contract: ADR 0294 (decision 15); the STA-347 stand-in barrel decision.
 */
export { DELIVERY_NOTIFIER_TARGET } from "#node/constants/delivery-notifier-target.constant";
export { MESSAGES_NOTIFIER_TARGET } from "#node/constants/messages-notifier-target.constant";
export { NotificationsNotifierDriver } from "#node/drivers/notifications-notifier.driver";
export { PostgresSuppressionListDriver } from "#node/drivers/postgres-suppression-list.driver";
export { registerNotificationMails } from "#node/functions/register-notification-mails.function";
export type { NotificationMails } from "#node/types/notification-mails.type";
export type { NotifierAddressMessage } from "#node/types/notifier-address-message.type";
export type { NotifierMessage } from "#node/types/notifier-message.type";
export type { NotifierTarget } from "#node/types/notifier-target.type";

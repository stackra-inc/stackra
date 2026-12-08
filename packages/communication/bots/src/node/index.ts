/**
 * Stackra file contract:
 * Purpose: Stand-in barrel: the `./node` entry of @stackra/bots: the root module, the link and webhook permissions,
 *          the confirm, unlink and register actions, the webhook status query and their input and output schemas,
 *          until `stackra gen` writes the entry barrels (STA-339).
 * Boundary: names each re-export and declares nothing.
 * Runtime: node
 * Governing contract: ADR 0294 (decision 15); the STA-347 stand-in barrel decision; STA-3700.
 */
export { TelegramLinkPermissions } from "#node/access/telegram-link.permissions";
export { TelegramWebhookPermissions } from "#node/access/telegram-webhook.permissions";
export { ConfirmTelegramLinkAction } from "#node/actions/confirm-telegram-link.action";
export { RegisterTelegramWebhookAction } from "#node/actions/register-telegram-webhook.action";
export { UnlinkTelegramAction } from "#node/actions/unlink-telegram.action";
export { BotsModule } from "#node/bots.module";
export { TelegramWebhookStatusQuery } from "#node/queries/telegram-webhook-status.query";
export { ConfirmTelegramLinkInput } from "#node/schemas/confirm-telegram-link-input.schema";
export { RegisterTelegramWebhookInput } from "#node/schemas/register-telegram-webhook-input.schema";
export { TelegramLinkOutput } from "#node/schemas/telegram-link-output.schema";
export { TelegramWebhookStatusInput } from "#node/schemas/telegram-webhook-status-input.schema";
export { TelegramWebhookStatusView } from "#node/schemas/telegram-webhook-status-view.schema";
export { UnlinkTelegramInput } from "#node/schemas/unlink-telegram-input.schema";

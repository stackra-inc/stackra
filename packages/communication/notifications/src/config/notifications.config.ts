/**
 * Stackra file contract:
 * Purpose: `NotificationsConfig`, the notifications configuration (key `notifications`): the `Notifier` driver gen's
 *          wiring selects by `config:notifications.driver`.
 * Boundary: a configuration class over `NotificationsOptions` whose only env map entry is `environment` (below); runway's `config.notifications` layer
 *           sets it per environment. A host overrides it as `class NotificationsConfig extends
 *           BaseNotificationsConfig` with `override` members only.
 *           Its env map is `environment` to `STACKRA_ENVIRONMENT`, which makes the field runtime-only (STA-2844): a
 *           deployed environment refuses the dev-only default at boot (ADR 0541 amendment of 2026-12-09, STA-3944).
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decisions 19 and 20); ADR 0146 as amended; ADR 0266 (decision 5).
 */
import { Config } from "@stackra/config";

import { NotificationsOptions } from "#core/schemas/notifications-options.schema";

/**
 * The notifications configuration.
 *
 * @example
 * import { NotificationsConfig as BaseNotificationsConfig } from "@stackra/notifications";
 *
 * export class NotificationsConfig extends BaseNotificationsConfig {
 *   override driver: DriverName<Notifier> = "memory";
 * }
 */
export class NotificationsConfig extends Config({
  schema: NotificationsOptions,
  env: { environment: "STACKRA_ENVIRONMENT" },
}) {}

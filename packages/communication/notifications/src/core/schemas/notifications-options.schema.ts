/**
 * Stackra file contract:
 * Purpose: `NotificationsOptions`, the shape of `NotificationsConfig`: which `Notifier` driver sends, which built-in
 *          target the `notifications` driver queues on (`messages` or `delivery`), where it reads each recipient's
 *          language (`localeDriver`: `identity` or `default_locale`, STA-3601), and the categories a recipient cannot
 *          mute and quiet hours never hold (`mandatoryCategories`).
 * Boundary: a shape class; it registers this package's own schema (`NOTIFICATIONS_CONFIG_SCHEMA`) for itself when the
 *           module loads, so `buildConfig(NotificationsConfig)` validates with no generated file. Runway sets the
 *           driver per environment (`notifications.driver`); code never names a production driver (ADR 0266).
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decisions 4, 19 and 26); ADR 0266 (decisions 1 and 5); ADR 0422 (as
 *                     amended by STA-1235); ACA-539, STA-964 (mandatory categories); stackra-218 (unsubscribe);
 *                     ADR 0414 (decision 1), STA-3601 (the recipient's language without hosting identity).
 */
import "#core/types/notifier-driver-name.type";
import "#core/types/recipient-locales-driver-name.type";
import { Secret } from "@stackra/config";
import type { DriverName } from "@stackra/container";
import { Field, registerSchemas, Schema } from "@stackra/validation";
import { z } from "zod";

import { NOTIFICATIONS_CONFIG_SCHEMA } from "#core/constants/notifications-config-schema.constant";
import type { RecipientLocales } from "#contracts/ports/recipient-locales.port";
import type { Notifier } from "#core/ports/notifier.port";

/**
 * The notifications settings of a member.
 *
 * @example
 * export class NotificationsConfig extends BaseNotificationsConfig {
 *   override driver: DriverName<Notifier> = "memory";
 * }
 */
export class NotificationsOptions extends Schema {
  /**
   * The built-in target of the `notifications` driver: `messages` (`messages.message.send@1`, mail only) or
   * `delivery` (`delivery.message.send@1`: category, data, market and mail, and address recipients). A host that
   * passes its own `NotifierTarget` overrides it.
   */
  // reason: two built-in target codes, a literal union with no enum and no `X$`
  @Field(z.enum(["messages", "delivery"]))
  target: "messages" | "delivery" = "messages";

  /** The HMAC key that signs and verifies unsubscribe tokens; empty until the secret is set. */
  @Secret("NOTIFICATIONS_UNSUBSCRIBE_KEY")
  unsubscribeKey = "";

  /**
   * The `Notifier` driver: `memory` keeps deliveries in the process for dev and tests; `notifications` (`./node`)
   * queues rendered mail on the notifications service.
   */
  driver: DriverName<Notifier> = "memory";

  /**
   * Where the `notifications` driver reads each recipient's language (the `RecipientLocales` driver): `identity`
   * asks the host's `IdentityResolver`, so each mail goes in the recipient's own language; `default_locale` asks
   * nothing and writes every mail in the member's default locale. A service whose identity is served remotely and
   * that binds no `IdentityResolver` sets `default_locale`, so it hosts neither `@stackra/identity` nor
   * `@stackra/privacy` (STA-3601). `identity` by default, so a host that binds identity keeps its languages.
   */
  localeDriver: DriverName<RecipientLocales> = "identity";

  /**
   * The category codes (`NotificationCategory` or a `messageCategory`, snake_case) a recipient cannot mute and quiet
   * hours never hold: emergency broadcast, pickup, a legal notice. Set per pack (runway `config.notifications`); none
   * here. Pass it to `canMute` and `sendAfter`.
   */
  mandatoryCategories: string[] = [];

  /**
   * The host's https one-click unsubscribe endpoint (RFC 8058); `unsubscribeLink` adds the signed `token`. Empty until
   * runway sets it.
   */
  unsubscribeUrl = "";

  /**
   * The VAPID contact (RFC 8292 `sub`) a push service may reach about this sender: a `mailto:` or `https://` URL, set
   * per environment in the member runway's config. Not a secret. Empty until runway sets it.
   */
  webPushVapidSubject = "";
}

registerSchemas([[NotificationsOptions, NOTIFICATIONS_CONFIG_SCHEMA]]);

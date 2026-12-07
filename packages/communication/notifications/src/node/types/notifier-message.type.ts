/**
 * Stackra file contract:
 * Purpose: `NotifierMessage`, one notification prepared for one principal, as the `notifications` Notifier driver hands
 *          it to its target's payload mapper: the template key, the category (and the delivery service's message
 *          category when the notification names one), the principal, the market, the locale its mail is written in,
 *          the data every channel renders and each rendered channel.
 * Boundary: a type only. The driver renders the mail channel once per locale its recipients read (each principal's
 *           own language as the bound `RecipientLocales` answers it, else the default locale); a channel the
 *           notification does not declare is absent from `channels`. The built-in targets' actions take no locale
 *           (the mail is already rendered in it); a host target may pass it on. No address is here: the target service
 *           resolves the principal's address (ADR 0134).
 * Runtime: node
 * Governing contract: ADR 0223 (as amended by ADR 0294 and ADR 0270); ADR 0134; ADR 0422 (decision 1, as
 *                     amended by STA-1235); STA-3543 (lane G: per-recipient language); STA-3601.
 */
import type { PublicId } from "@stackra/contracts";

import type { NotificationCategory } from "#core/enums/notification-category.enum";

/** A notification for one principal, ready for the target's payload. */
export interface NotifierMessage {
  /** The notification's snake_case stem (`order_receipt`), the target's template key. */
  readonly template: string;

  /** The notification's category, for preferences and consent. */
  readonly category: NotificationCategory;

  /** The delivery service's category code (`security`) from `Notification({ messageCategory })`; absent otherwise. */
  readonly messageCategory?: string;

  /** The recipient principal's public id. */
  readonly principalId: PublicId<"usr">;

  /** The Market the call acts in (`sa`), when the host binds a `MarketContext`; undefined otherwise. */
  readonly market: string | undefined;

  /**
   * The locale `channels.mail` is written in (`ar-SA`): the recipient's own when `RecipientLocales` answers one, else
   * the default.
   */
  readonly locale: string;

  /** What the notification's `data(event)` returned, or the event. */
  readonly data: unknown;

  /** Each rendered channel the notification declares. */
  readonly channels: {
    /** The mail: subject, HTML and plain text. */
    readonly mail?: { readonly subject: string; readonly html: string; readonly text: string };
  };
}

/**
 * Stackra file contract:
 * Purpose: the `notifications` driver of the `Notifier` port: prepares each notification, renders its mail (subject and
 *          `.mail.tsx` body) and queues one call of its target action per recipient. The target is configurable: any
 *          service's action and a payload mapper that receives the template key, the category, the principal, the
 *          market and each rendered channel. A host's subclass's `target` wins; otherwise config `notifications.target` picks
 *          the built-in one: `messages` (`messages.message.send@1` with the mail, the default) or `delivery`
 *          (`delivery.message.send@1` with the category code, data, market and mail).
 * Boundary: a recipient is a principal or, when the target has an `addressPayload`, a mail address with no account:
 *           a scope recipient, or an address the target cannot take, is refused before anything is queued, because
 *           the target addresses one person. A message the mapper answers `null` for is skipped. The mail body comes
 *           from `registerNotificationMails`; the subject and body are rendered once per locale the recipients read:
 *           each principal's language as the bound `RecipientLocales` answers it (matched to the member's shipped
 *           locales, so `ar-SA` reads `ar-SA`, else `ar`), and the default locale for an address with no account, a
 *           principal the source has no language for, or an unshipped language. The driver never injects
 *           `IdentityResolver` itself: config `notifications.localeDriver` picks the source (`identity`, the
 *           default, over the host's resolver; `default_locale`, no lookup), so a service whose identity is remote
 *           sends without hosting `@stackra/identity` or `@stackra/privacy` (STA-3601). Every recipient's language
 *           is read before anything is queued, so a source outage queues nothing and the caller's retry sends the
 *           right language; a principal identity refuses for good (unknown, no verified address) reads the default
 *           locale and is still handed to the target, which answers for its address. A right-to-left locale renders
 *           `dir="rtl"`. The market is the bound `MarketContext`'s, read once per notification. A redelivered queued
 *           call is harmless: the target action derives its Idempotency-Key from the input. The constructor takes class
 *           tokens only (ADR 0294 rule 17), so a host target is a member, not an argument.
 *           It lists `worker` in `runtimes` (ADR 0542 decision 5, STA-3922): its whole import closure is Workers-safe,
 *           which the `worker-driver-closure` repository check proves.
 * Runtime: node
 * Governing contract: ADR 0223 (as amended by ADR 0294 and ADR 0270); ADR 0260 (decision 4: queued calls); ADR 0266
 *                     (decision 5: config picks the driver); ADR 0134 (no address leaves the producer); ADR 0422
 *                     (decision 1, as amended by STA-1235); ADR 0414 (decision 1: the principal's locale); STA-3543
 *                     (lane G: mail in each recipient's language); STA-3601 (the language source is a port).
 */
import type { AssetLibrary } from "@stackra/assets";
import type { ClientTransport } from "@stackra/clients/contracts";
import { Driver, kindOf } from "@stackra/container";
import { formatMessage, matchDeviceLocale, mergeCatalogues, NumberingSystem } from "@stackra/i18n";
import type { I18nConfig, I18nKey, Locale } from "@stackra/i18n";
import type { MarketContext } from "@stackra/integrations/contracts";

import type { NotificationsConfig } from "#config/notifications.config";
import type { RecipientLocales } from "#contracts/ports/recipient-locales.port";
import type { Notification } from "#core/bases/notification.base";
import { prepareNotification } from "#core/functions/prepare-notification.function";
import { Notifier } from "#core/ports/notifier.port";
import type { NotificationDelivery } from "#core/types/notification-delivery.type";
import type { Recipient } from "#core/values/recipient.value";
import { NotificationsClient } from "#node/clients/notifications.client";
import { DELIVERY_NOTIFIER_TARGET } from "#node/constants/delivery-notifier-target.constant";
import { MESSAGES_NOTIFIER_TARGET } from "#node/constants/messages-notifier-target.constant";
import { NOTIFICATION_MAILS } from "#node/constants/notification-mails.constant";
import type { NotifierAddressMessage } from "#node/types/notifier-address-message.type";
import type { NotifierMessage } from "#node/types/notifier-message.type";
import type { NotifierTarget } from "#node/types/notifier-target.type";
import type { MailRenderOptions } from "#react/mail/mail-render-options.type";
import { renderMailBody } from "#react/mail/render-mail-body.function";

/** The catalogues of one locale, by namespace. */
type Messages = MailRenderOptions["messages"];

/** One rendered mail: subject, HTML and plain text. */
type RenderedMail = { readonly subject: string; readonly html: string; readonly text: string };

/** The built-in targets config `notifications.target` names. */
const TARGETS = { messages: MESSAGES_NOTIFIER_TARGET, delivery: DELIVERY_NOTIFIER_TARGET } as const;

/**
 * Queues rendered notifications on the target service.
 *
 * @example
 * // gen's wiring, when `notifications.driver` is `notifications`
 * notifications: () => import("@stackra/notifications/node").then((m) => m.NotificationsNotifierDriver),
 *
 * // a host whose service is not `messages`
 * export class CrmNotifierDriver extends NotificationsNotifierDriver {
 *   protected override readonly target = { action: SEND_NOTICE_ACTION, payload: toNotice };
 * }
 */
export class NotificationsNotifierDriver extends Driver(Notifier, {
  runtimes: ["node", "worker"],
}) {
  /**
   * The action queued per recipient and its payload mappers; a host's subclass overrides it, else config
   * `notifications.target` names the built-in one (`messages` when absent).
   */
  // oxlint-disable-next-line typescript/no-explicit-any -- reason: each target's input is its own action's
  protected readonly target: NotifierTarget<any> | undefined = undefined;

  /** The target service's client. */
  private readonly client: NotificationsClient;

  /** The notifications configuration; its `target` names the built-in target. */
  private readonly config: NotificationsConfig | undefined;

  /** The running call's Market, when the host binds one. */
  private readonly market: MarketContext | undefined;

  /** The member's locales, fallbacks, right-to-left set and digits. */
  private readonly i18n: I18nConfig;

  /** Resolves the public URL of a module asset a body shows. */
  private readonly assets: AssetLibrary;

  /** Answers each principal's language; none renders every mail in the default locale. */
  private readonly locales: RecipientLocales | undefined;

  /** The merged catalogues by locale, loaded once. */
  private readonly messages = new Map<Locale, Promise<Messages>>();

  /**
   * @param transport - the transport topology picked for calls to the notifications service.
   * @param i18n - the member's i18n configuration.
   * @param assets - the published assets.
   * @param market - the running call's Market, passed to the mapper; none when the host binds no `MarketContext`.
   * @param config - the notifications configuration; its `target` names the built-in target (`messages` when
   *                 absent).
   * @param locales - answers each principal's language (config `notifications.localeDriver` picks its driver), so
   *                  each mail is rendered in it; none renders every mail in the default locale.
   */
  constructor(
    transport: ClientTransport,
    i18n: I18nConfig,
    assets: AssetLibrary,
    market?: MarketContext,
    config?: NotificationsConfig,
    locales?: RecipientLocales,
  ) {
    super();
    this.client = new NotificationsClient(transport);
    this.config = config;
    this.i18n = i18n;
    this.assets = assets;
    this.market = market;
    this.locales = locales;
  }

  /**
   * Queues `notification` for `event` to each recipient, through the target.
   *
   * @throws TypeError when a recipient is a scope, or a mail address the target cannot take, or the notification has
   *         a `mail` method but no registered body.
   * @throws ClientError when a mapped payload breaks the target action's input; the calls before it are queued.
   */
  async notify(notification: Notification, event: object): Promise<void> {
    // oxlint-disable-next-line typescript/no-explicit-any -- reason: each target's input is its own action's
    const chosen: NotifierTarget<any> = this.target ?? TARGETS[this.config?.target ?? "messages"];
    const deliveries = await prepareNotification(notification, event);
    const [first] = deliveries;
    if (first === undefined) return;
    const name = notification.constructor.name;
    const recipients = deliveries.map(({ recipient }) => {
      if (recipient.principalId !== null) return { principalId: recipient.principalId };
      if (recipient.email === null)
        throw new TypeError(
          `${name} names a scope recipient; the notifications driver addresses one person at a time`,
        );
      if (chosen.addressPayload === undefined)
        throw new TypeError(
          `${name} names a mail address; the configured target takes principals only (use notifications.target: delivery)`,
        );
      return { email: recipient.email };
    });
    // Every language is read before anything is queued; a mail is rendered once per locale that reads it.
    const locales = await Promise.all(deliveries.map(({ recipient }) => this.localeOf(recipient)));
    const mails = new Map<Locale, Promise<RenderedMail>>();
    const mailIn = (locale: Locale): Promise<RenderedMail> | undefined => {
      if (first.mail === null) return undefined;
      let rendered = mails.get(locale);
      if (rendered === undefined) {
        rendered = this.renderMail(name, notification, first, locale);
        mails.set(locale, rendered);
      }
      return rendered;
    };
    const rendered = await Promise.all(locales.map((locale) => mailIn(locale)));
    const messageCategory = kindOf(notification.constructor)?.options["messageCategory"] as
      | string
      | undefined;
    const base = {
      template: templateKeyOf(name),
      category: first.category,
      ...(messageCategory === undefined ? {} : { messageCategory }),
      market: this.market?.market(),
      data: first.data,
    };
    for (const [index, to] of recipients.entries()) {
      const mail = rendered[index];
      const message = {
        ...base,
        locale: locales[index] ?? this.i18n.defaultLocale,
        channels: mail === undefined ? {} : { mail },
      };
      const input =
        "email" in to
          ? chosen.addressPayload?.({
              ...message,
              email: to.email,
            } satisfies NotifierAddressMessage)
          : chosen.payload({ ...message, principalId: to.principalId } satisfies NotifierMessage);
      if (input !== null && input !== undefined) await this.client.send(chosen.action).queue(input);
    }
  }

  /**
   * The locale `recipient`'s mail is written in: a principal's own language matched to the shipped locales, when the
   * bound `RecipientLocales` answers one; else, or for an address with no account, the default locale.
   *
   * A principal the source has no language for (it does not look one up, or identity refuses that principal for
   * good) also gets the default locale: refusing the whole fan-out would hold every other recipient's mail behind
   * one account the target service answers for on its own, as it did before languages were read.
   *
   * @throws when the source cannot answer for a principal (an outage, a retryable refusal); nothing is queued yet.
   */
  private async localeOf(recipient: Recipient): Promise<Locale> {
    if (this.locales === undefined || recipient.principalId === null)
      return this.i18n.defaultLocale;
    const locale = await this.locales.localeOf(recipient.principalId);
    if (locale === undefined) return this.i18n.defaultLocale;
    return matchDeviceLocale([locale], this.i18n.locales) ?? this.i18n.defaultLocale;
  }

  /**
   * The subject, HTML and text of `delivery`'s mail, in `locale`.
   *
   * @throws TypeError when the notification has no registered body.
   */
  private async renderMail(
    name: string,
    notification: Notification,
    delivery: NotificationDelivery,
    locale: Locale,
  ): Promise<RenderedMail> {
    const body = NOTIFICATION_MAILS.bodies.get(notification.constructor);
    if (body === undefined || delivery.mail === null)
      throw new TypeError(`${name} has no mail body: run stackra gen to register its .mail.tsx`);
    const messages = await this.messagesOf(locale);
    const subject = formatMessage(
      messages,
      delivery.mail.subjectKey as I18nKey, // prepareNotification refuses a mail without a subject
      delivery.mail.subjectValues,
      this.i18n.numerals === NumberingSystem.User ? locale : `${locale}-u-nu-${this.i18n.numerals}`,
    );
    const { html, text } = renderMailBody(body, delivery.data, {
      locale,
      messages,
      i18n: this.i18n,
      asset: (entry) => this.assets.resolve(entry).url,
    });
    return { subject, html, text };
  }

  /** The catalogues of `locale`, merged along its fallback chain (the most specific wins). */
  private messagesOf(locale: Locale): Promise<Messages> {
    let loaded = this.messages.get(locale);
    if (loaded === undefined) {
      const fallbacks = [...(this.i18n.fallbacks[locale] ?? [])];
      fallbacks.reverse();
      const chain = [...new Set([...fallbacks, locale])];
      loaded = Promise.all(
        [...NOTIFICATION_MAILS.catalogues].map(async ([namespace, loaders]) => {
          const catalogues = await Promise.all(
            chain.flatMap((tag) => {
              const load = loaders[tag];
              return load === undefined ? [] : [load().then((module) => module.default)];
            }),
          );
          return [namespace, mergeCatalogues(catalogues)] as const;
        }),
      ).then((entries) => Object.fromEntries(entries) as Messages);
      this.messages.set(locale, loaded);
    }
    return loaded;
  }
}

/** The target's template key of a notification class, its snake_case stem (`order_receipt`). */
function templateKeyOf(name: string): string {
  return name
    .replace(/Notification$/, "")
    .replaceAll(/([a-z0-9])([A-Z])/g, "$1_$2")
    .toLowerCase();
}

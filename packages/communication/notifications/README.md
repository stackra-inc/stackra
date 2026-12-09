# @stackra/notifications

<!--
Stackra file contract:
Purpose: the package's reader guide: notifications, channels and providers, inbound WhatsApp, templates and testing.
Boundary: documentation only; the code and the ADRs win on any difference.
Runtime: none
Governing contract: ADR 0086; ADR 0223; ADR 0294; ADR 0356; ADR 0448; STA-964; stackra-207 (STA-1360); stackra-218 (STA-1376).
-->

Messages to people (ADR 0086, 0223 as amended by 0294). A notification is a class beside the model it concerns,
`resources/<model>/<name>.notification.ts`. It extends `Notification({ category })`. `recipients(event)` names who
hears it, and the type of that parameter is the trigger. An optional `data(event)` reads what every channel renders.
Each channel is a method the class declares. The mail body is a `.mail.tsx` class component of the same stem. Gen
compiles it at build time, and it is rendered to HTML and text. There is no template engine at run time (R-26).
Strings are i18n keys, never literals. The package was `@stackra/mail` (ADR 0294 decision 23).

**Tier:** `tier:lib` (`packages/communication/notifications`). Entries `.`, `./contracts`, `./node`, `./react` and
`./testing`. Depends on `@stackra/contracts`, `@stackra/container`, `@stackra/config`, `@stackra/validation`,
`@stackra/i18n`, `@stackra/money`, `@stackra/assets`, `@stackra/errors`, `@stackra/events` (the `DeliveryRecorded`
event and the `EventOutbox` it is written to), `@stackra/integrations` (provider Integrations and the provider resolver), `@stackra/clients` (`./node` queues through it), `@stackra/support` (`base64url`, `htmlToText`) and `@stackra/csp`
(`sanitizeHtml`, for `richText`). React is an
optional peer, needed by `./node`, `./react` and `./testing` only.

## What is here

| Entry         | Symbol                                                                         | Use                                                                                                |
| ------------- | ------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------- |
| `.`           | `Notification`                                                                 | the kind base: `Notification({ category })`, with `recipients(event)`                              |
| `.`           | `NotificationCategory`                                                         | `transactional`, `activity`, `marketing`; case data `mutable`, `optIn`                             |
| `.`           | `Recipient`                                                                    | `Recipient.principal(id)`, `.scope(scope)`, `.address(email)`                                      |
| `.`           | `MailMessage` (type)                                                           | what `mail(data, mail)` returns: `mail.subject(key, values)`                                       |
| `.`           | `Notifier`                                                                     | the port gen's listener calls: `notify(notification, event)`                                       |
| `.`           | `MemoryNotifierDriver`                                                         | the `memory` driver: keeps deliveries for tests and dev                                            |
| `.`           | `NotificationsConfig`, `NotificationsConfig$`, `NotificationsOptions`          | key `notifications`: `driver`, `target`, `localeDriver`, `mandatoryCategories`, `unsubscribeUrl`, `unsubscribeKey`, `webPushVapidSubject`, `webPushTimeout` |
| `.`           | `NotificationDelivery`, `NotificationOptions`, `NotifierDriverName`, `RecipientLocalesDriverName` | types                                                                                              |
| `./contracts` | `RecipientLocales`                                                             | where the `notifications` driver reads each recipient's language: `localeOf(principalId)`          |
| `.`           | `IdentityRecipientLocalesDriver`, `DefaultLocaleRecipientLocalesDriver`        | its `identity` driver (over the host's `IdentityResolver`) and `default_locale` (no lookup)        |
| `./contracts` | `MailTransport`, `OutboundMail` (type)                                         | the port a mail provider driver implements (`Driver(MailTransport)`)                               |
| `./contracts` | `MailAttachment`, `MailFeature`, `MailSender` (types)                          | attachments by bytes or storage ref; the optional parts a provider carries                         |
| `./contracts` | `PreferenceStore`                                                              | delivery preferences per recipient, category and channel: `allows`, `set`                          |
| `.`           | `MemoryPreferenceStoreDriver`, `preferenceAllows`                              | the `memory` driver and the answer every driver gives                                              |
| `.`           | `unsubscribeLink`, `verifyUnsubscribeToken`, `listUnsubscribeHeaders`          | signed one-click unsubscribe and the RFC 8058 headers                                              |
| `.`           | `MailFeatureUnsupportedError`                                                  | `mail_feature_unsupported`: the provider cannot carry a part of the mail                           |
| `./contracts` | `SmsTransport`, `OutboundSms` (type)                                           | the port an SMS provider driver implements                                                         |
| `./contracts` | `InAppStore`, `InAppMessage`, `InAppEntry` (types)                             | a person's in-app inbox: `append`, `list`, `markRead`                                              |
| `./contracts` | `ChatTransport`, `OutboundChatMessage`, `MessageAction` (types)                                  | the port a chat app driver implements (Slack, Teams, Telegram)                                     |
| `./contracts` | `WhatsAppInbound`, `InboundWhatsApp`, `InboundWhatsAppCartItem` (types)        | reads customer texts, native carts and replies from a webhook                                      |
| `.`           | `MemoryWhatsAppInboundDriver`, `MetaWhatsAppInboundDriver`                     | the `memory` and `meta` (Cloud API) drivers of `WhatsAppInbound`                                   |
| `.`           | `META_WHATSAPP_WEBHOOK_SIGNATURE`                                              | Meta's `hmac` signature recipe for the Integration's `webhooks`                                    |
| `./contracts` | `NotificationDeliveryEvent` (type)                                             | one delivery outcome: `deliveryId`, `channel`, `provider`, `status`, `at`                          |
| `.`           | `DeliveryRecorded`                                                             | the `notifications.delivery.recorded.v1` integration event of an outcome                           |
| `./node`      | `NotificationsNotifierDriver`                                                  | the `notifications` driver: queues rendered mail on the service                                    |
| `./node`      | `MESSAGES_NOTIFIER_TARGET`, `DELIVERY_NOTIFIER_TARGET`                         | the built-in targets config `notifications.target` names                                           |
| `./node`      | `NotifierTarget`, `NotifierMessage`, `NotifierAddressMessage` (types)          | what a host's own target is written with                                                           |
| `./node`      | `registerNotificationMails`, `NotificationMails` (type)                        | gen's registration of the mail bodies and lang loaders                                             |
| `./react`     | `useMail`, `MailProps` (type)                                                  | what a `.mail.tsx` body imports                                                                    |
| `./testing`   | `renderMail`, `MemoryNotifier` (type)                                          | render a body in a locale; read what was sent                                                      |
| `./testing`   | `MailTransportFake`, `SmsTransportFake`, `InAppStoreFake`, `ChatTransportFake` | a double of each channel port                                                                      |

## A notification

```ts
import {
  type MailMessage,
  Notification,
  NotificationCategory,
  Recipient,
} from "@stackra/notifications";
import { I18n } from "#stackra/i18n";

export class OrderReceiptNotification extends Notification({
  category: NotificationCategory.Transactional, // preferences cannot mute it
}) {
  constructor(private readonly orders: OrderService) {
    super();
  }

  recipients(event: OrderPaid): Recipient[] {
    return [Recipient.principal(event.customerId)];
  }

  async data(event: OrderPaid): Promise<OrderReceiptData> {
    const row = await this.orders.findOneOrFail({ id: event.orderId });
    return OrderReceiptData.create({ order: this.orders.toView(row) });
  }

  mail({ order }: OrderReceiptData, mail: MailMessage): MailMessage {
    return mail.subject(I18n.orders.order_receipt.mail.subject, { id: order.id });
  }
}
```

Gen derives the key (`orders.order_receipt`), the trigger (`OrderPaid`), the channels (the methods present), the queue
(`notifications`) and the mail body (`order-receipt.mail.tsx`). Its listener calls `Notifier#notify` once per event id,
after commit. No recipient means no data read; a recipient named twice gets one delivery.

The listener is generated: `stackra gen` writes `OrderReceiptNotificationListener` to `#stackra/notifications`, binds it
with the `Notifier` and the notification, and subscribes it to `OrderPaid` (STA-3602), so you write none. An older
hand-written listener, or an action, job or service, that injects the notification keeps working: gen then writes none
for it, so nothing is sent twice. A notification whose `recipients` parameter is not an event gets no listener: send it with
`app.get(Notifier).notify(notification, input)`.

## A mail body

```tsx
import { Html, Text } from "@react-email/components";
import { type MailProps, useMail } from "@stackra/notifications/react";
import { Component } from "#stackra/ui";

export class OrderReceiptMail extends Component<MailProps<typeof OrderReceiptNotification>> {
  mail = useMail(); // t, money, asset, richText, locale, dir for the recipient

  render() {
    const { t, money, locale, dir } = this.mail;
    const { order } = this.props; // OrderReceiptData
    return (
      <Html lang={locale} dir={dir}>
        <Text>{t(I18n.orders.order_receipt.mail.intro, { id: order.id })}</Text>
        <Text>{money(order.totals.totalMinor, order.totals.currency)}</Text>
      </Html>
    );
  }
}
```

`MailProps<typeof X>` is what `data(event)` resolves to, or the event when there is no `data` method. `useMail()` throws
outside a mail render.

### Tenant and client HTML

Every string a body passes (a prop, an ICU value) is escaped. HTML that a tenant or a client wrote, such as a branch's
welcome note from the console editor, goes in through `richText`, which writes back only what `sanitizeHtml`
(`@stackra/csp`) keeps under the rich-text allowlist: no script, style, event handler, `style` attribute, image or
non-http(s)/mailto link. The sanitized text is in the plain-text part too. A body never writes
`dangerouslySetInnerHTML`: `react/no-danger` is an error in `*.mail.tsx` (`@stackra/oxlint-config`, STA-2582).

```tsx
const { richText } = this.mail;
return <Html lang={locale} dir={dir}>{richText(this.props.branch.welcomeNoteHtml)}</Html>;
```

`richText(html, policy)` takes a narrower `HtmlPolicy` (only paragraphs, say). The policy is intersected with the
rich-text default (`narrowHtmlPolicy` from `@stackra/csp`), so it can only take away: a tag or attribute the default
refuses, such as `img` and its `src` or a link `target`, is dropped whatever the policy allows.

## Delivery

`NotificationsConfig.driver` picks the `Notifier` driver; runway sets it per environment (ADR 0266): `memory` (in `.`)
keeps deliveries in the process, and `notifications` (`NotificationsNotifierDriver` in `./node`) queues each mail on the
notifications service. The notifications service owns delivery, preferences, the log and the inbox (ADR 0223 as amended
by 0270). Its `MailTransport` drivers (`memory`, `resend`) implement the port from `./contracts`; the SMS, in-app and
chat ports are there for the same split, and provider drivers stay with their integrations (ADR 0308).

The `notifications` driver renders the subject and the `.mail.tsx` body, then queues its target action through
`@stackra/clients` once per principal. The default target (`MESSAGES_NOTIFIER_TARGET`) is `messages.message.send@1`
(`{ mail, to: { principalId }, subject, html, text }`). A host whose service has another module or input declares its
own `NotifierTarget` as the `target` member of a subclass (the constructor takes class tokens only): any action ref and
a payload mapper that receives a `NotifierMessage` (template key, category, principal, market from the bound
`MarketContext`, the data and each rendered channel) and answers the action's input, or `null` to skip that principal
(ADR 0422):

```ts
export class CrmNotifierDriver extends NotificationsNotifierDriver {
  protected override readonly target: NotifierTarget<typeof SEND_NOTICE_ACTION> = {
    action: SEND_NOTICE_ACTION,
    payload: ({ template, principalId, category, market, channels }) => ({
      template,
      principalId,
      category,
      market,
      mail: channels.mail,
    }),
  };
}
```

Without a host target, config `notifications.target` picks a built-in one (ADR 0422 as amended): `messages` (the
default above) or `delivery` (`DELIVERY_NOTIFIER_TARGET`), the OS notifications service's `delivery.message.send@1`:
`{ notification, category, to, data, mail, market }`. Its `category` is the notification's `messageCategory` (the
service's own code, `security`) or else its `NotificationCategory`; `data` is the data's top-level strings and numbers;
`mail` is the rendered mail or `null`, since the service picks the channels from the category's chain.

```ts
export class InvitationNotification extends Notification({
  category: NotificationCategory.Transactional,
  messageCategory: "security",
}) {
  recipients(event: InvitationCreated): Recipient[] {
    return [Recipient.address(event.email)]; // a person with no account yet
  }
}
```

`Recipient.address(email)` is for a person with no principal yet (an invitation, a partner lead); the driver hands it to
the target's `addressPayload` as a `NotifierAddressMessage` (`email` in place of `principalId`), and refuses it before
anything is queued when the target has none (`MESSAGES_NOTIFIER_TARGET` takes principals only). Use
`Recipient.principal(id)` whenever the person has an account, so the address stays with identity (ADR 0134).

The `notifications` driver needs the body of each notification and the member's lang loaders. Gen writes the call into
`#stackra/registrations` when a notification has a `.mail.tsx` body, so an app never writes it (STA-3602):

```ts
import { registerNotificationMails } from "@stackra/notifications/node";
import { catalogues } from "#stackra/i18n";

registerNotificationMails({
  bodies: [[OrderReceiptNotification, OrderReceiptMail]],
  catalogues,
});
```

Only the mail channel is rendered and a scope recipient is refused. Each mail is written in its reader's language
(STA-3543): the driver asks the bound `RecipientLocales` port (the last constructor argument) for each principal's
language and matches it to the member's shipped locales (`ar-SA` reads `ar-SA`, else `ar`, else the default). An address
with no account, a principal the source has no language for, or an unshipped language gets the default locale. The mail
is rendered once per locale, and a right-to-left locale renders with `dir="rtl"` (the body's `<Html dir>` reads
`useMail().dir`). Every language is read before anything is queued, so a source outage queues nothing and the caller's
retry sends the right language. `NotifierMessage.locale` names the locale for a host's own target.

Config `notifications.localeDriver` picks the `RecipientLocales` driver:

| Driver           | Reads the language from                                   | Needs bound in the service                                   |
| ---------------- | --------------------------------------------------------- | ------------------------------------------------------------ |
| `identity`       | the host's `IdentityResolver` (`principalOf(id).locale`)  | an `IdentityResolver`: `@stackra/identity`, or a remote driver |
| `default_locale` | nowhere: every mail is in the member's default locale     | nothing                                                      |

`identity` is the default, so a host that binds identity keeps each reader's language. The driver never injects
`IdentityResolver` itself, so a service whose identity is served remotely sends notifications without hosting
`@stackra/identity` or `@stackra/privacy` and their actions and migrations (STA-3601): it sets the language source in its
runway config.

```yaml
# services/platform/runway.yaml: identity is the remote OS identity service; this service only sends
environments:
  production:
    config:
      notifications:
        driver: notifications
        localeDriver: default_locale
```

Runway config is per environment, so set `localeDriver: default_locale` beside `driver: notifications` in every
environment that selects that driver (`preview` and `staging` too); an environment on the `memory` driver reads no
language. When a remote `IdentityResolver` driver is bound in that service, switch to `identity` and each mail goes in
its reader's language again. With `identity` selected and nothing binding `IdentityResolver`, the container throws
`UnresolvedPortError` naming `IdentityResolver` when it builds the `Notifier` (at boot, for a host whose listener
injects it), before anything is queued.

An in-app entry carries its product (`InAppMessage.product`), and `InAppStore.list(recipient, { product })` answers one
product's entries, for a per-product inbox and the ethical wall between products.

## Channels and providers

Products declare channels, never providers (ADR 0223 decision 2). The provider behind a channel is chosen per tenant
and Market by `@stackra/integrations`' `ProviderResolver` (ADR 0356): the tenant's own Connection first, then the
Market's platform Connection, both data.

| Channel port (`./contracts`)                                | Driver (`.`)                                      | Providers (connectors in OS integrations)       |
| ----------------------------------------------------------- | ------------------------------------------------- | ----------------------------------------------- |
| `MailTransport`                                             | `ConnectionMailTransportDriver`                   | Resend, SES                                     |
| `SmsTransport`                                              | `ConnectionSmsTransportDriver`                    | Unifonic, Taqnyat, Twilio, Cequens              |
| `WhatsAppTransport`                                         | `ConnectionWhatsAppTransportDriver`               | Meta WhatsApp (Cloud API)                       |
| `PushTransport`                                             | `DevicePushTransportDriver`                       | Expo (mobile) and Web Push (VAPID, `aes128gcm`) |
| voice (`VoiceGateway` of `@stackra/integrations/contracts`) | `ProviderResolver.resolve("voice", <host's map>)` | Twilio                                          |

The vendor Integrations and Connections live in the OS integrations service (owner decision R3-8), so the host passes
them: each `Connection*TransportDriver` is abstract and the host's subclass declares its connection class per provider
code as `drivers`, and `DevicePushTransportDriver` its Expo Integration as `expo`. Constructors take class tokens only
(ADR 0294 rule 17), so gen can wire them.

```ts
export class OsSmsTransportDriver extends ConnectionSmsTransportDriver {
  protected override readonly drivers = SMS_CONNECTIONS; // provider code to the OS's vendor connection class
}
```

- Every connection transport sends once per idempotency key through `SendLog` (keys and provider ids only).
- A device the push service reports gone is revoked through `PushTokenStore`; `receipts` reads Expo receipts.
- An Expo push names its Android channel when `OutboundPush.channelId` is set: the notification's category code, one
  of the app's `PushConfig.androidChannels` ids, so the person mutes a category in the system settings (STA-1536).
- A message can carry buttons (`MessageAction`: label, link, optional `primary` or `danger` style). A chat message
  lists them in `OutboundChatMessage.actions`; a push names the app's action category in `OutboundPush.category` and the
  links in `actions`, which the `device` driver passes to Expo (`categoryId`, the links in `data.actions`) and in the
  Web Push payload. A button only opens its link, so a link that acts carries its own proof (ADR 0533).
- The VAPID keys are platform secrets: `WEB_PUSH_VAPID_PUBLIC_KEY`, `WEB_PUSH_VAPID_PRIVATE_KEY`. The contact is
  configuration, `NotificationsConfig.webPushVapidSubject` (a `mailto:` or `https://` URL set in the member runway's
  config), passed to the driver as its last constructor argument; while a host passes none or leaves it empty, the
  driver still reads the `WEB_PUSH_VAPID_SUBJECT` secret (STA-2162, until os moves to config).
- A Web Push goes through `outboundFetch`, once, within `NotificationsConfig.webPushTimeout` (a `Duration` up to five
  minutes, `PT10S` by default; a driver built with no config gets the same 10 seconds). A push service that does not
  answer in time is `ProviderUnavailableError`, which the delivery job retries (ADR 0260 amendment 2026-12-09).

### Mail parts (stackra-218)

`OutboundMail` carries, besides `to`, `from`, `subject`, `html` and `text`: `cc`, `bcc`, `replyTo`, `headers` and
`attachments`. A `MailAttachment` has a `filename`, a `contentType`, either `content` (bytes) or `ref` (a storage key the
sender reads, so a large PDF never rides in the job payload), and a `contentId` when shown inline (`cid:logo`).

`ConnectionMailTransportDriver` hands the whole mail to the sender. A vendor `MailSender` that cannot carry some part
lists the parts it does carry in `supports` (`MailFeature`: `attachments`, `attachmentRefs`, `inline`, `cc`, `bcc`,
`replyTo`, `headers`); a mail using any other is refused with `MailFeatureUnsupportedError` before the provider is
called, and recorded `failed`. No `supports` means every part is carried. A header name or value that could inject
another header (a line break, a colon in the name) is refused with a `TypeError`.

### Suppression list (STA-3543)

The `SuppressionList` port (`./contracts`) holds the addresses a channel no longer sends to: a hard bounce (`bounced`),
a spam report (`complained`), or one suppressed by hand (`manual`). It never stores an address: drivers keep
`suppressionKey(channel, address)`, the SHA-256 hex of the channel and the trimmed, lower-cased address (ADR 0134).

| Driver                          | Entry   | Keeps                                                                       |
| ------------------------------- | ------- | --------------------------------------------------------------------------- |
| `MemorySuppressionListDriver`   | `.`     | a map in the process, for dev and tests                                     |
| `PostgresSuppressionListDriver` | `./node` | `notifications.suppressions`, per tenant in the platform form (migration 0001) |

A row belongs to the call's tenant, or to the platform outside one (NULL `tenant_id`); every tenant honours a platform
entry (a bounce on the platform's own sending domain), prefers its own, and never lifts the platform's.

Pass the list as the last argument of `ConnectionMailTransportDriver`. Before choosing a provider it refuses a suppressed
`to` with `RecipientSuppressedError` (`recipient_suppressed`, recorded `failed` under the provider code `suppression`)
and drops a suppressed `cc` or `bcc` copy. A retry of a key sent before the suppression still answers its first id.

```ts
const mail = new OsMailTransportDriver(resolver, log, outbox, clock, suppressions);
await suppressions.add(NotificationChannel.Mail, "ada@example.com", "bounced");
```

The provider's delivery callbacks (Resend webhooks in the OS connections) add `bounced` and `complained` entries and
record the matching `DeliveryRecorded` status. The service that receives a callback is not always the one that keeps
the list, and an address never crosses the event bus, so the receiver relays `suppressionKey`'s hash of each bounced
or complaining address and the keeper adds it with `addKey` (STA-3554). `assertSuppressionKey` refuses a key that is
not 64 lower-case hex characters, so a key computed another way is never stored where no `find` could match it.

```ts
await suppressions.addKey(NotificationChannel.Mail, report.recipientKey, "complained");
```

### Delivery events (stackra-207)

Each transport records its outcomes as `DeliveryRecorded`, the integration event `notifications.delivery.recorded.v1`
(the events package needs a dotted name, so the batch's `delivery_recorded` reads `delivery.recorded`). Its fields are a
`NotificationDeliveryEvent` from `./contracts`: `deliveryId` (the idempotency key), `channel`, `provider` (the provider
code of the host's map, `expo` or `web-push` for push), `status` and `at` (ISO 8601). Ids and codes only, never an address
or content.

| Status      | Recorded when                                                                                |
| ----------- | -------------------------------------------------------------------------------------------- |
| `sent`      | the provider accepted the message (a repeated key records nothing again)                     |
| `failed`    | the provider refused it (`ProviderRefusedError`); an outage records nothing, the job retries |
| `revoked`   | the push service reported the device gone                                                    |
| `delivered` | not recorded by this package yet: it comes from provider status callbacks                    |
| `bounced`   | the provider's callback reported a hard bounce (version 1 since STA-3543, owner ruling Q18)  |
| `complained` | the provider's callback reported a spam complaint (version 1 since STA-3543)               |

The outbox is an optional trailing constructor argument (`outbox`, then `clock`, then the mail transport's
`suppressions` on the connection transports; `outbox`
after the clock on `DevicePushTransportDriver`). Without one, nothing is recorded:

```ts
const sms = new OsSmsTransportDriver(resolver, log, outbox, clock);
```

### Mail through a hosting platform (`app_services`, STA-3635)

An app hosted on a platform (a member app on Workers for Platforms) sends mail through the platform's app-services
route instead of a provider of its own: `AppServicesMailTransportDriver` posts each mail to
`<appServicesUrl>/api/app-services/email/send`. It uses `outboundFetch` only, so it runs on workerd, and it holds no key:
the platform adds the app's identity outside the app and chooses the provider (Resend today, another provider later)
behind the same route.

Everything is config (runway `config.notifications`):

| Field                  | Default          | Meaning                                                                    |
| ---------------------- | ---------------- | -------------------------------------------------------------------------- |
| `appServicesUrl`       | `""`             | the platform's base address (`https://`, or `http://` for a local preview) |
| `appServicesMailKind`  | `"notification"` | the kind the platform files the mail under (limits and footer)             |
| `appServicesTimeoutMs` | `10000`          | how long to wait for the platform's answer (1 to 60 seconds)               |

The call goes through `outboundFetch` once (the delivery job owns the retries); a platform that does not answer within
`appServicesTimeoutMs` is `ProviderUnavailableError` with reason `timeout`.

The idempotency key goes out as `Idempotency-Key` and the platform replays the first answer, so a retried job never
sends twice. The platform sends from its shared domain and adds the one-click unsubscribe headers, so `from` is not
sent and `List-Unsubscribe` headers are dropped. Copies, attachments and other headers are refused with
`MailFeatureUnsupportedError`; an address on the platform's stop list is `RecipientSuppressedError`; 408, 429, 5xx and
a lost connection are `ProviderUnavailableError` (retryable); another refusal is `ProviderRefusedError` with the
platform's code only. An empty `appServicesUrl` fails closed.

### Vendor drivers moved (STA-1281)

The eight vendor Integrations (Resend, SES with its SigV4 signer `signAwsV4`, Unifonic, Taqnyat, Twilio, Cequens, Meta
WhatsApp, Expo) and the `MAIL_CONNECTIONS`, `SMS_CONNECTIONS`, `WHATSAPP_CONNECTIONS` and `VOICE_CONNECTIONS` maps
left this package for the OS integrations service (os-104). Copy them from
`packages/communication/notifications/src/core/providers/`, `src/core/constants/*-connections.constant.ts` and
`src/core/functions/sign-aws-v4.function.ts` at commit `8d3f7b2` (`figentra/sta-666-wave12` before the move). They
import only public names (`@stackra/notifications`' `twiml`, `@stackra/notifications/contracts`,
`@stackra/integrations`, `@stackra/config`).

## Inbound WhatsApp (ADR 0448)

`WhatsAppInbound.read(body)` turns one verified WhatsApp webhook delivery into `InboundWhatsApp` messages: `text`,
`cart` (a native cart order: catalogue id, retailer ids, quantities and `MoneyAmount` unit prices) and `reply` (a
button or list row the business sent, or a template quick reply), each with the provider's message id, the customer's
E.164 number, the receiving business number's `channelId` and the id of the business message it answers (`replyTo`).

```ts
if (
  !(await verifyHmacWebhook(
    headers,
    body,
    META_WHATSAPP_WEBHOOK_SIGNATURE,
    [appSecret],
    clock.now(),
  ))
)
  throw InvalidSignatureError.create();
for (const message of await inbound.read(body)) await whatsappInbox.handle(message); // the host's own handler
```

- Verify first: the Meta Integration (OS integrations) declares `webhooks: { scheme: "hmac", signature:
META_WHATSAPP_WEBHOOK_SIGNATURE, ... }`, so `@stackra/webhooks` checks `x-hub-signature-256` before `read` runs.
- `meta` reads the Cloud API payload; statuses, media, locations and reactions are left out, as is any malformed
  message or a price its currency cannot hold. It never throws for the body.
- `memory` (dev and tests): `push(...messages)`, and the next `read` hands them out.
- The host dedupes by message id, maps `channelId` to its scope and routes carts, orders and replies (Commerce,
  OS messaging). The Meta subscribe handshake (`hub.challenge`) is the host route's.

## Templates, quiet hours and escalation

| Symbol                                                | Use                                                                                        |
| ----------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| `resolveTemplate(candidates, query)`                  | the cascade: locale chain first, then the nearest scope's override, then the code default  |
| `TemplateVariant`, `TemplateOverrides`                | a restricted record takes only the content-free variant; no fallback to the full one       |
| `assertContentFree(template)`, `RestrictedFieldError` | refuses a content-free template that reads more than `kind` and `link` (`ContentFreeData`) |
| `canMute(category, mandatory)`                        | false for a mandatory or transactional category: preferences cannot mute it                |
| `sendAfter({ category, mandatory, quietHours, now })` | the send time: now for a mandatory category or outside quiet hours, else the window's end  |
| `dueEscalations(steps, state, now)`                   | the escalation steps due for an unacknowledged notification                                |

The mandatory categories, quiet hours, channel order and escalation steps are data (settings floors, settings, rule
sets), never defaults here.

### Content-free templates (STA-964)

A record of a restricted data class (a privileged matter, a safeguarding notice, a clinical record) renders only its
content-free variant, and that variant reads nothing of the record: its kind, as a label in the recipient's language,
and a link that opens it after sign-in (`ContentFreeData`, the fields in `CONTENT_FREE_FIELDS`). `resolveTemplate`
checks the template it returns, and the notifications service calls `assertContentFree` when a studio override is
saved, so `{kind} for {client_name}` is refused with `RestrictedFieldError` (`restricted_field`, the field named).
The default wording is `templates.content_free.record` (`You have an update on a {kind}. Sign in to read it: {link}`).
A mail document reference is checked where it is authored, not here.

### Mandatory categories (ACA-539)

A pack lists the categories a recipient cannot mute and quiet hours never hold, as configuration:

```ts
export class NotificationsConfig extends BaseNotificationsConfig {
  override mandatoryCategories = ["emergency_broadcast", "pickup"];
}

canMute(notification.messageCategory ?? notification.category, config.mandatoryCategories); // false: no mute switch
sendAfter({ category, mandatory: config.mandatoryCategories, quietHours, now }); // now, even at 23:00
```

Codes are `NotificationCategory` cases or a delivery service's `messageCategory` codes (snake_case); none is
mandatory by default, and a transactional notification is never mutable either way.

### Preferences and one-click unsubscribe (stackra-218)

`PreferenceStore` (`./contracts`) keeps a person's choice per category and channel. Every driver answers through
`preferenceAllows(category, mandatory, choice)`: a category that cannot be muted is always allowed, a recorded choice
wins otherwise, and with none marketing (opt-in) is off and the rest on. `set(..., false)` on a mandatory or
transactional category records nothing and returns false. `MemoryPreferenceStoreDriver` reads the mandatory list from
`NotificationsConfig`; the notifications service ships the stored driver.

Bulk mail (a category `canMute` allows muting: activity, marketing, a mutable service category) carries the RFC 8058
headers. The link holds an HMAC-SHA256 token over the principal's id and the category, signed with the
`NOTIFICATIONS_UNSUBSCRIBE_KEY` secret (`unsubscribeKey`); the endpoint is `unsubscribeUrl` (https):

```ts
const link = await unsubscribeLink({
  recipient,
  category,
  key: config.unsubscribeKey,
  url: config.unsubscribeUrl,
});
const headers = listUnsubscribeHeaders(category, config.mandatoryCategories, link); // {} for transactional
await transport.send({ ...mail, headers: { ...mail.headers, ...headers } }, key);

// the endpoint's POST handler (List-Unsubscribe=One-Click)
const target = await verifyUnsubscribeToken(token, config.unsubscribeKey); // undefined when forged
if (target)
  await preferences.set(target.recipient, target.category, NotificationChannel.Mail, false);
```

The token does not expire: it can only mute a mutable category, which the person can turn back on. An empty key is
refused rather than signing with nothing.

## Testing

```ts
import { renderMail, type MemoryNotifier } from "@stackra/notifications/testing";

const out = await renderMail(OrderReceiptMail, data, { locale: "ar" }); // reads assets/lang/ar/*.json
expect(out.text).toContain("3 بنود");
expect(out.html).toContain('dir="rtl"');

const sent = (app.get(Notifier) as MemoryNotifier).sent(OrderReceiptNotification);
expect(sent[0]?.recipient).toEqual(Recipient.principal(order.customerId));
```

`renderMail` reads the member's own lang files from the working directory (the base language, then the regional
overlay) unless a test passes `messages`. `MailTransportFake`, `SmsTransportFake`, `InAppStoreFake` and
`ChatTransportFake` stand in for their ports.

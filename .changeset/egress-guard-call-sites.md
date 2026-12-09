---
"@stackra/webhooks": minor
"@stackra/ai": patch
"@stackra/integrations": minor
"@stackra/notifications": minor
---

Send every outbound request to a URL a tenant, a user or a model chose through the egress guard of `@stackra/egress`
(ADR 0546, STA-3983). Upgrade note: "Upgrade to 0.37", changes 8 to 11.

- `@stackra/webhooks`: `register` resolves an https URL and refuses it when any address is private, loopback,
  link-local or cloud metadata (`webhook_url_refused`); `HttpWebhookSenderDriver` posts through `egressFetch`, so a
  host re-pointed since registration is refused before anything is sent. An `s3:` target is written only to a bucket
  the new `WebhooksConfig.s3Buckets` grants to the endpoint's scope (`<scope path>=<bucket>@<account>`), with that
  account as `ExpectedBucketOwner`; `register` refuses an ungranted bucket (`webhook_bucket_not_granted`).
  `WebhookObject` gains the required `expectedBucketOwner`. `WebhooksConfig.trustedHosts` names a deployment's own
  private receivers.
- `@stackra/ai`: the page reader and the remote tool source check every URL and redirect hop with the guard
  (`passesEgress`) and send through `egressFetch` by default, so a public name resolving to a private address is
  `egress_refused`.
- `@stackra/integrations`: a base URL placeholder can no longer move the host (`resolveBaseUrl`): a host placeholder is
  one DNS label (`^[a-z0-9-]{1,63}$`) or, as the whole host, a host name, every other one is percent-encoded, and the
  result keeps the declared scheme, port and host. A base URL a tenant's connection fills goes through `egressFetch`
  and is never retried on a refusal. The SIP gateway fetches a `play` URL through the guard.
- `@stackra/notifications`: Web Push goes only to `NotificationsConfig.webPushHosts` (FCM, Mozilla autopush, Apple web
  push and WNS by default) through `egressFetch`, with redirects not followed.

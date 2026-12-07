---
"@stackra/notifications": minor
---

A service can send through `Notifier` without hosting `@stackra/identity` and `@stackra/privacy` (STA-3601). The
`notifications` driver no longer injects `IdentityResolver`: it reads each recipient's language through the new
`RecipientLocales` port (`./contracts`), and config `notifications.localeDriver` picks its driver:

- `identity` (the default, `IdentityRecipientLocalesDriver` in `.`) asks the host's `IdentityResolver`, as the driver
  did before, so a host that binds identity keeps each reader's language and nothing changes for it;
- `default_locale` (`DefaultLocaleRecipientLocalesDriver` in `.`) asks nothing and writes every mail in the member's
  default locale, so a service whose identity is served remotely binds no `IdentityResolver` and so hosts neither
  identity nor privacy (today 21 actions and 4 migrations between them).

Set `notifications.localeDriver: default_locale` in the service's runway config, beside `driver: notifications` in
every environment that selects that driver, to send without identity. A host that constructs
`NotificationsNotifierDriver` by hand passes a `RecipientLocales` driver as its last argument
(`new IdentityRecipientLocalesDriver(identity)`) where it passed the `IdentityResolver`.

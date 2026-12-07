---
"@stackra/gen": minor
"@stackra/notifications": patch
---

`stackra gen` now wires notifications end to end (STA-3602). For each notification whose `recipients` parameter is an
event, it writes `<Name>NotificationListener` to `#stackra/notifications` (`.stackra/gen/notifications.ts`), binds it in
the wiring with the `Notifier` port and the notification, and subscribes it to that event in `#stackra/registrations`;
a trigger from another service gets its client event and Encore subscription like any listener. When a notification has
a sibling `.mail.tsx` body, the registrations also call `registerNotificationMails` with the bodies and `#stackra/i18n`'s
`catalogues`. An app no longer writes the listener or the mail registration by hand; a hand-written listener, action,
job or service that already injects a notification is kept and gen writes none for it, so nothing is sent twice. A notification sent by hand
(its `recipients` parameter is not an event) gets no listener. The notifications README now shows the generated call.

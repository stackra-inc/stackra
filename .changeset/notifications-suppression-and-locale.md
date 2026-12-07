---
"@stackra/notifications": minor
---

Add a suppression list and send mail in each reader's language (STA-3543).

- `SuppressionList` port (`./contracts`) with `Suppression` and `SuppressionReason` (`bounced`, `complained`,
  `manual`). Drivers keep a SHA-256 hash of the address, never the address: `MemorySuppressionListDriver` (`.`) and
  `PostgresSuppressionListDriver` (`./node`) over the new `notifications.suppressions` table (migration 0001,
  tenant-owned in the platform form, so a platform entry is honoured by every tenant). `suppressionKey` is exported.
- `ConnectionMailTransportDriver` takes an optional `SuppressionList` as its last argument. It refuses a suppressed
  recipient with `RecipientSuppressedError` (`recipient_suppressed`, recorded `failed`) before choosing a provider,
  and drops a suppressed `cc` or `bcc` copy.
- `DeliveryRecorded` (`notifications.delivery.recorded.v1`) gains the `bounced` and `complained` statuses in version 1
  (owner ruling Q18: no consumer has shipped).
- `NotificationsNotifierDriver` takes an optional `IdentityResolver` as its last argument and renders each mail in the
  reader's own language (matched to the shipped locales; the default for an address, an unshipped language or no
  resolver), once per locale, right-to-left for Arabic. Every language is read before anything is queued; a
  principal identity refuses for good (unknown, no verified address) reads the default and is still sent.
  `NotifierMessage` gains `locale`.

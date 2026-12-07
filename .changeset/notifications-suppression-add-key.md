---
"@stackra/notifications": minor
---

`SuppressionList.addKey(channel, key, reason)` suppresses an address by `suppressionKey`'s hash alone, for a service
that keeps the list but receives a provider's delivery callback relayed from another service: the relayed event carries
the hash, so no address crosses the event bus (STA-3554). The `memory` and `postgres` drivers write the same entry `add`
writes, and `assertSuppressionKey` (new, `.`) refuses a key that is not 64 lower-case hex characters.

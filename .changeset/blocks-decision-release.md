---
"@stackra/blocks": minor
---

A pressed decision card is freed only by a `write_failed`, `rate_limited` or `busy` refusal that names its token, each
time it arrives, the same rule as the client's; any other refusal leaves it waiting. Waiting decisions show even when
the thread has no message yet, and a sent question back is freed the same way when a refusal names its ask.

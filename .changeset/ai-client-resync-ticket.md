---
"@stackra/ai": minor
---

The assistant client after the second review (ADR 0538 amendment of 2026-12-05). Only a sequenced frame resets the
backoff, so a lasting gap backs off and ends in an error after five failures (gap resyncs, failed opens and failed
ticket mints all count). Frames that cannot be read (bad JSON, too large in UTF-8 bytes, too deep) are skipped by the
`seq` their head shows, and every skip ends the open answer with a `part_not_shown` error and shows an error, a skipped
`state` included. Ticket mints time out after 10 seconds, a 4401 close mints once more, and SSE sends the ticket in a
header and names its stream on every POST. A `busy`, `rate_limited` or `write_failed` refusal frees a pressed decision.
`toChatTransport` holds chunks per run, subscribes only between `attach()` and its unsubscribe, and a send no longer
drops a held run. The mock answers a reset with the thread's history.

---
"@stackra/actions": patch
---

`MemoryRateLimitStoreDriver` no longer grows without end. A bucket that has refilled to capacity is the same as no bucket, so every 256 takes the store drops the ones whose refill time has passed, and a hard cap of 50,000 live buckets drops the least recently used one when a flood of distinct keys (one per spoofed address) would otherwise fill memory. Dropping a bucket that is not yet full gives its key a fresh bucket; the cap is reached only by a key flood, never by real traffic. The store also exposes `size`, the number of buckets held (STA-3979, F11 of the 2026-12-09 security audit).

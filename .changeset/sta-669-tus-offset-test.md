---
"@stackra/media": none
---

Tests only, no release: the `tusOffsetOf` test no longer expects null for " 7" and "7 ". HTTP does not count whitespace around a header value as part of it, so `Headers` drops it and the offset reads as 7; the test now says so, and a space inside the value is still refused (STA-669).

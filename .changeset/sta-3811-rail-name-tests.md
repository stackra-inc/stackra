---
"@stackra/ui": none
---

Tests only, no release: the rail's and the compact sidebar row's name tests accept the name jsdom computes. jsdom trims the spoken leading space of a count or a status and has no layout to space a row's parts, so it reads "Inbox(5)" where a browser reads "Inbox (5)"; the tests still prove the count and the status come after the label (STA-3811).

---
"@stackra/ui": none
---

Tests only, no release: the two native tests that load the whole icon registry mock every icon it imports again. The record pager's chevron-up, the attachment card's shield-alert and the Requirements Center's four marks reached the registry but not these mocks, so both suites failed to load (STA-3747, STA-3799, STA-3735).

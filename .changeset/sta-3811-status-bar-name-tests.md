---
"@stackra/ui": none
---

Tests only, no release: the status bar tests accept the button names jsdom computes. jsdom trims the space a tone's spoken prefix ends with and has no layout to put it back, so it reads "Error:Sync failing" where a browser reads "Error: Sync failing"; the tests still prove the tone comes first (STA-3811).

---
"@stackra/ui": none
---

Tests only, no release: the hold-to-confirm test lets go of Space after the dialog has closed, where focus went back, instead of on the button the closed dialog no longer has, and checks the confirm still ran once (STA-3049).

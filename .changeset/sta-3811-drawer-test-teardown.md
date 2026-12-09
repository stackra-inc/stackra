---
"@stackra/ui": none
---

Tests only, no release: the drawer tests unmount before they restore the IntersectionObserver stand-in and the window width. A bottom sheet left open drew again for the wider window after the stand-in was gone and failed the test in its teardown (STA-3811).

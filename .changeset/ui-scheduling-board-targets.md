---
"@stackra/ui": patch
---

`SchedulingBoard`: a booking is at least 24 px wide plus its 1 px inset (WCAG 2.2 SC 2.5.8), so a short booking on the two-week timeline can still be pressed. An hour's label in the slot header is drawn above the next slots' headers it runs over, so axe can read its background (STA-3866).

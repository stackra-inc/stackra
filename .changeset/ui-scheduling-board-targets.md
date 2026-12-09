---
"@stackra/ui": patch
---

`SchedulingBoard`: a booking is at least 24 px wide plus its 1 px inset (WCAG 2.2 SC 2.5.8), so a short booking on the two-week timeline can still be pressed. An hour's label in the slot header is drawn above the next slots' headers it runs over, so axe can read its background (STA-3866).

Under 2.5 rem a booking shows only its tone and edge, with its words in its accessible name, and a parent's item (web and native, closures included) is drawn with a dotted edge instead of faded, so its words keep 4.5:1.

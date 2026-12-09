---
"@stackra/ui": minor
---

`Frame variant="phone"` now reads as an iPhone: the 390 by 844 point screen in a thin `graphite-900` device with a `graphite-700`
band (the same in light and dark, never a brand tint), concentric radii, a status bar (9:41, signal, wi-fi and battery
from the icon set, mirrored in right-to-left), the Dynamic Island and the home indicator, all scaled to the width
given through container units (288 px by default; `className="w-56"` scales it). The content sits inside the 59 and 34
point safe areas as whole items: pass the screen's parts as direct children and an item that does not fit is left out
instead of cut, with a soft fade into the bottom safe area. The `window` bar now sits on the surface with a hairline
(no grey band), neutral dots and the address in a pill that ends in an ellipsis before the dots; `window` keeps one soft
shadow, while `plain` and `schematic` lie flat with one fine edge. `UI_ICONS` gains `signal`, `wifi` and
`battery-full`. An Android phone and a native `Frame` are follow-ups.

---
"@stackra/ui": minor
---

Live collaboration parts for web and native (STA-3422, ADR 0346 decision 4). `CursorLayer` wraps a surface and draws
the collaborators' live cursors over it on a click-through overlay, turning surface units into screen points with a
`viewport` (pan and zoom), so a caller writes no positioning style. `LiveCursor` is one pointer with a name tag (an
optional image and activity line) that glides to each position and fades while idle. `PresenceBar` shows who is here
as avatars ringed in their cursor colour with an active, idle or away dot and word, a "+N" count, an optional "Show
cursors" switch and a slot for the app's own controls; with `onMemberPress` each person is a button. `presenceSlotOf`
gives a person the same colour slot (the theme's `chart-1` to `chart-5`) in the bar and on the layer. New contract
types `PresenceStatus`, `PresenceMember`, `CursorLayerItem`, `CursorLayerViewport` and the three props contracts; new
words under `ui::presence_bar` in all seven locales.

---
"@stackra/ui": minor
---

`Modal` takes `size="window"`, a large window centred over the app for settings and other big pages (STA-3811). It is 80 % of the viewport's width, held between 960 and 1200 px, by 86 % of its height, held between 640 and 860 px, with the theme's modal corners and overlay shadow, over the backdrop colour at 45 % with no blur, so the app stays in view around it.

- `Modal.Expand` (⤢) fills the screen with the window and a second press restores it. It is named, and its tooltip says, "Expand" or "Restore", in all seven languages. The app places it on the pages that need the room, and the window fills the screen only while one is mounted.
- `isExpanded`, `defaultExpanded` and `onExpandedChange` let the app own the state and remember it on the device; the package stores nothing.
- `onOpenOutside` runs on Mod+Shift+Enter (⇧⌘↵), so the app can open the page outside the window. The cheat sheet lists it as "Open outside the window".
- Below a 1024 px viewport the window is a full-screen sheet that rises from the bottom, with no Expand. On native it is a full-screen page.

The dialog carries its shape as `data-window` (`window`, `expanded` or `sheet`), and `ModalWindowShape` lists them.

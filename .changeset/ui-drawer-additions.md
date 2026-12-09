---
"@stackra/ui": minor
---

One drawer width scale, and the drawer's width menu, notice band, layer strips and drawer area (STA-3811). `DrawerWidth`
is the one scale for every side drawer: `narrow` 400 px, `standard` 640 px (the default), `wide` 960 px and `full`.
The plain `Drawer` (web and native) and the drawers addressed by the URL (`RouteDrawer`, `StackedDrawer`,
`OverlayDrawer`) take it as `width`; the resize edge snaps to 400, 640 and 960, Shift with the arrows steps between
them (the arrows alone move the edge 8 px, the Splitter's rule), Home goes to 400, and a width remembered on an old
step reads as the nearest new one. `ResourceDrawer`'s head is 56 px with a
16 px title and gains the width menu (Narrow, Standard, Wide, Full, the width now checked; W opens it), which sets and
remembers the width as the edge does, `full` included; its foot is 56 px, and `notice` puts one `Alert` in a polite
live region under the head. A layer under the top one is drawn at the top width plus 28 px per layer between, dimmed
and inert, with a 28 px strip that names it and goes back to it. `DrawerArea` wraps the main area so drawers stand over
it only, 8 px in from its edges, with the scrim on the area alone; `useDrawerLayer()` gains `width`, `canSetWidth` and
`setWidth`.

Migration: `size` is deprecated on both drawers for one minor release and still works, drawn at the nearest step. On
`Drawer`, `sm` is `width="narrow"`, `md` (560 px, the old default) and `lg` (720 px) are `width="standard"` (640 px).
On the URL drawers the old `narrow` (560 px, the old default) and `standard` (760 px) are `width="standard"`, and the
old `wide` (1040 px) is `width="wide"` (960 px); the names match the new scale but not its pixels, so pass `width`
rather than keeping `size`. `DrawerSize`, `RouteDrawerSize` and `useDrawerLayer().size` are deprecated with them.

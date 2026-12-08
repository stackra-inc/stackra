---
"@stackra/ui": minor
---

Drawers addressed by the URL (STA-3051). `RouteDrawer` is a drawer whose open state is a route: a link opens it, a
reload keeps it at the same step (`useDrawerStep`, `?step=2`, written with replace) and Back closes it; `onClose`
leaves the route after the exit animation. `StackedDrawer` opens a layer over the drawer it is declared in
(`useDrawerStack().open(id)`, addressed by `?layer=`); a stack holds three layers, the third opens as a page and a
fourth is refused. `OverlayDrawer` is the overlay base, built on `Sheet`: sizes `narrow` (560 px), `standard`
(760 px), `wide` (1040 px) and `full` (`RouteDrawerSize`), an inner edge that resizes from 480 to 1280 px and snaps
within 40 px of a size, a width remembered per `kind`, a bottom sheet below 900 px and a form on the full screen
below 640 px (`isForm`), the inline end in right-to-left, one scrim (the page colour at 55 % over a 6 px blur, solid
under reduced transparency), a `preview` beside the drawer with no scrim, and a transition gate (`OVERLAY_GATE`) so
the next overlay opens only once nothing moves. `ResourceDrawer` is the shared layout: Back, title, subtitle, chips
and Close; a pinned toolbar; one scrolling body; a sticky footer with one primary action that ⌘↵ presses. Escape
closes the top layer (an open picker first) and `useDrawerLayer().setDirty(true)` makes Close, Cancel, Back, Escape
and ⌘[ ask inside the drawer before dropping edits; focus goes back to what opened the drawer. `@stackra/ui` imports
no router: `DrawerUrlProvider` takes a `DrawerUrl` adapter (read a parameter, replace some), and
`useHistoryDrawerUrl()` is the one for a page with no router. `Sheet` gains the web-only `onAnimationEnd`,
`backdropClassName`, `contentClassName` and `contentStyle`. `Drawer` is unchanged.

---
"@stackra/ui": minor
---

Add `Splitter`, the one accessible resize handle for every edge between two zones, on web (STA-3811). It is a focusable window splitter (`role="separator"` with its orientation, value, bounds and a name in all seven languages) on the shared `useResizeHandle`, and the caller owns the size.

- A drag lands on a snap step (`steps`) it comes within 8 px of, and a double-click goes back to `defaultValue`.
- The arrow keys move the edge 8 px, Shift with them goes to the next step, and Home and End go to the ends. With `onCollapse`, Enter or a drag past half the smallest size collapses the box.
- It works on both axes, and a vertical one follows the reading direction, so right-to-left mirrors it.

`Sidebar.Rail`, `SidePanel.Handle`, `SplitView`, `Drawer`, the drawers addressed by the URL and `BottomDock` now draw it, with the shell's steps (the sidebar 200, 280, 360 and 480; the side panel 300, 380, 480 and 600; a split view 360, 440 and 560; the dock 120, 220 and 360; the drawers 400, 640 and 960). Their props don't change, but their handles do: the arrow keys move 8 px instead of 16 (the drawers addressed by the URL step between 400, 640 and 960 with Shift now, and move 8 px without it), and every handle has a double-click reset. `useSidePanel()` also returns the panel's `defaultWidth`.

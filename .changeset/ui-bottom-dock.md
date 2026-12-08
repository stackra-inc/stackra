---
"@stackra/ui": minor
---

Add `BottomDock`, a panel along the bottom of a desktop app's main area, on web (STA-3811). It is 220 px tall with a 36 px head of tabs, then the app's own actions, over the selected tab's panel, which scrolls inside.

- The app owns the tabs (`tabs`: a stable `id`, the words and an optional `count`) and draws the selected tab's panel with `renderPanel(id)`, so a tab can move to another place and keep its content. A count shows only above zero and is part of the tab's name ("Problems, 3 items").
- The top edge resizes the dock from 120 to 480 px. A drag lands on 120, 220 or 360 when it comes close, the arrow keys move it 8 px, Shift with them goes to the next step, and a double-click puts back the starting height.
- A collapse button folds the dock to its head and back, and `onClose` adds a close button.
- `tabMenu(id)` gives each tab the app's own menu, such as "Move to" another place, opened by a right-click or Shift+F10; `onTabAction(id, action)` reports the choice.
- The selection, the height and the collapsed state can each be owned by the app or left to the dock.

A phone has no dock, so there is no native twin: show the same tabs one at a time in a sheet. The words are in all seven languages.

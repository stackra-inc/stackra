---
"@stackra/ui": minor
---

New `EditorTabs`, on the web (STA-3811): the closable document tab strip over a workbench. Each tab shows an icon, a label that ends in an ellipsis past 260 px and an unsaved dot that is also spoken, with a "Close <label>" button. Delete, Backspace and the middle button close a tab, Alt with an arrow moves it, and a right-click or Shift+F10 opens its menu. A "+" and the app's own actions end the strip, which scrolls sideways with an "All tabs" menu when the tabs overflow.

New `TabHosts`, on the web: the places tabs move between. A tab's menu offers "Move to" each other host, and a tab dragged onto another host's strip lands where it is dropped. `selectionAfterClose` and `moveTab` (from `.`) help the app pick the next tab and apply a move. The words are in all seven languages.

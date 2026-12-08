---
"@stackra/ui": minor
---

New `StatusBar` on the web (STA-3811): the 26 px bar along the bottom of a desktop app's frame. It is a landmark named "Status" that holds a start group and an end group of 22 px items: `StatusBar.Item` for plain words and `StatusBar.Button` for an item that opens what it reports. An item can carry an icon, a dot and a tone from the feedback family; the tone is drawn in the theme's colours and also said in words, and `isLive` reads an item's changes out politely. The arrow keys move between the bar's buttons, the words truncate instead of wrapping, and right-to-left mirrors the bar. A phone has no status bar, so the part is web only. The words are in all seven languages.

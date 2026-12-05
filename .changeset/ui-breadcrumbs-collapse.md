---
"@stackra/ui": minor
---

The web `Breadcrumbs` collapse on a narrow screen (STA-3298): below `collapseBelow` (640 px by default) a trail of three
or more steps shows its first step, a "show more" button whose menu holds the middle steps as links, and the current
page. The button is in the reading and tab order, opens from the keyboard, closes with Escape back onto itself and is
named by the new `ui::breadcrumbs.more` phrase in all seven languages; the trail mirrors right to left. `collapse`
(`"narrow"`, `"always"`, `"never"`) fixes the form. The app header's breadcrumbs take it with no change. When the window crosses the
threshold under a focused step that goes, focus moves to the "show more" button or the first hidden step.

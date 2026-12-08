---
"@stackra/ui": minor
---

The Sidebar takes three layouts and three fold states (STA-3811). `layout` is `grouped` (the default: the places under their headings, the open place's pages under it), `two-level` (a strip of the places beside the open place's pages) or `workspace` (grouped, with a Today card on top). `state` (`open`, `folded`, `hidden`) with `onStateChange` folds every layout to the same 52 px strip of the places, in the same order, and a hidden sidebar peeks while the pointer rests on its edge. The Sidebar also takes `density="compact"` for 30 px rows, the person's pin (`isPinned`, `onPinnedChange`), and rows with a `code`, a `status` and `meta`. The folded rail is now 52 px wide, and a double click on a resizable `Sidebar.Rail` resets the width, so a press alone no longer folds an open resizable sidebar.

New on the web: `NavigationRail`, the 52 px strip of an app's places; the SidePanel's `strip` state, with `SidePanel.Strip` and `SidePanel.StripItem`; and `FoldNote`, the "Folded to make room" note with Keep open. `adaptiveAsidesOf` (from `.`) decides which aside folds to make room. The words are in all seven languages.

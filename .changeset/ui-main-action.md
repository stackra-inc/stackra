---
"@stackra/ui": minor
---

`Button` takes `isMainAction`: its view's one main action, drawn in the core variant (STA-3811). With it the types refuse any other variant, so a secondary, quiet or destructive button can never be one. One per view stays the caller's rule: a dialog or a drawer has its own.

- The keycap: on the web, its `shortcut` (or its `action`'s) sits in an inset keycap at the inline end, the left in Arabic, with its keys left to right. The keys join its accessible name ("Approve A"). Pressed, the keycap sinks: the theme's pressed shadow and 1 px of travel, with no travel under reduced motion. Without a key, or with hints hidden, it is the flat core button.
- The route: while its work runs (`isLoading`, or the promise `onPress` returns, which keeps it busy until it settles), a thin line travels along its bottom edge in place of the spinner. When the promise resolves, the route ends in a check, said as "Done", for the theme's `hold`. A rejection, or `isLoading` turning false, ends it without the check. Reduced motion holds the line still.

A phone has no keys to show, so on native the main action is the flat core button, busy while its work runs. The "Done" is in all seven languages.

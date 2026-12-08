---
"@stackra/ui": patch
---

`SegmentedControl` puts its selected highlight under the chosen option in Arabic and every other right-to-left
locale (STA-3708). On the web the thumb is placed with `inset-inline-start` from the option's logical start, so a
measurement taken before the page's `dir` flipped stays right, and it is measured again when the track resizes. On
native the thumb is anchored at the logical `start` edge and moved by the option's logical start, read from the
row's own layout, so it is right under a global RTL and a per-view `direction` alike. No new props.

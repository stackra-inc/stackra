---
"@stackra/ui": patch
---

A selecting `List` names each option by its `label`, or else by all of its visible text, even when the app draws a
row's title, description or end content with `Text` (STA-3614). Before, React Aria handed the row's first `Text` the
option's label slot, so a screen reader heard only the name ("Walk Studio") and never the state, plan or counts, a
`label` had no effect, several parts shared one id, and axe reported `label-content-name-mismatch` on every row. The
list now clears React Aria's text slots around a row's content.

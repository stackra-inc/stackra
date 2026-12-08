---
"@stackra/ui": patch
---

`Stepper` keeps its labels apart at phone width (STA-3709). Across the top, each label now stays inside its own
step: it wraps at spaces, breaks a word longer than the column instead of running into the next step, and stops at
two lines. The steps keep at least 0.5rem between neighbours, at 360 and 390 px, in English and Arabic. The clamp is
visual only, so a screen reader still reads every label in full. A vertical stepper is unchanged.

---
"@stackra/privacy": patch
---

`EraseSubjectWorkflow`'s fourth constructor argument, the container, is optional again (STA-3462). 0.35 added it so
an incomplete erasure can warn the bound `Logger`, which made every saga built by hand with the three arguments of
0.34 (the starter's erasure test, for one) a type error. A service still gets the container from gen and logs the
warning; a saga built without one still counts the unredacted messages on its receipt, `SubjectErased` and ack, and
logs nothing.

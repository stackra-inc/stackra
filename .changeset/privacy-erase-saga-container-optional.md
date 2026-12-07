---
"@stackra/privacy": patch
---

`EraseSubjectWorkflow`'s new fourth constructor argument, the container, is optional (STA-3462), so a saga built by
hand with the three arguments of 0.34 (the starter's erasure test, for one) still compiles. A service gets the
container from gen and logs `privacy.erasure_unredacted`; a saga built without one still counts the unredacted
messages on its receipt, `SubjectErased` and ack, and logs nothing.

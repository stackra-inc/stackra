---
"@stackra/gen": patch
---

`GEN_REACHED_PORTS` now names `WorkflowRunner`, which the action pipeline reaches for a service that declares a
workflow. A dependency imported only through its `./contracts` entry that drives the workflow runner stays fully
hosted, so its driver table is written instead of being demoted.

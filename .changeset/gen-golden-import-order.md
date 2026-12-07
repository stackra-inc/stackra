---
"@stackra/gen": none
---

The app-clients golden snapshot lists the channels service's imports in the order gen writes them (STA-2705):
`importLines` sorts every import block by specifier (ADR 0294 decision 26), so the `#node/queries/…` lines come before
the `#node/schemas/…` ones. The golden was committed with a query's input beside its query, an order gen never
printed, so `golden.test.ts` failed on every run. Gen's output does not change, so nothing is released.

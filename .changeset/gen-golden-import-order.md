---
"@stackra/gen": none
---

The app-clients golden snapshot lists the channels service's imports in the order gen writes them (STA-2705):
`importLines` sorts every import block by specifier (ADR 0294 decision 26), so the `#node/queries/…` lines come before
the `#node/schemas/…` ones. The golden was committed with a query's input beside its query, an order gen never
printed, so `golden.test.ts` failed on every run. The webhook-route golden is rewritten with what gen writes since the
load-shedding bulkhead (STA-1467): its cron handler runs with `{ shed: false }` and its HTTP adapter answers a
turned-away call through `app.handlers.shed`; the golden was committed from a tree before that change. Gen's output
does not change, so nothing is released.

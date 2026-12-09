---
"@stackra/app": none
"@stackra/gen": none
---

Tests only, no release: the `./worker` export test of `@stackra/app` lists `workerDevRun` and `WORKER_DEV_RUN`, which #1740 added, and gen's Workers boot test checks that a service without `@stackra/iam` gets no `hyperdriveInvocation` import or call, rather than no mention at all (the driver comment names it in every boot) (STA-3793).

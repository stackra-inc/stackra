---
"@stackra/cli": patch
---

The Workers export now compiles MikroORM's entity functions in a fresh Node process each time. `registerEntities` keeps the first schema of each table for the life of a process, so when `stackra dev` re-exported a Workers service after an edit, the compile still saw the entities as they were before the edit, and the Worker ran with stale hydrators and comparators. The child process also no longer sees the deploy's tokens: it gets only the variables Node needs to start (STA-3765).

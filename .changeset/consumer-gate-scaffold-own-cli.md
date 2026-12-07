---
"@stackra/cli": patch
---

`stackra consumer-gate --product scaffold` runs `stackra create` and `stackra new service` with core's own CLI again
(STA-3462). The new app pins `@stackra/cli` but the gate installs it only later, from the packed tarballs, so the
front door refused `new service` ("this app pins @stackra/cli ... but has not installed it"). The scaffold steps now
run with `STACKRA_DELEGATED=1`, the documented way to force the launcher's own copy, and a gate step can pass its own
environment variables through `ConsumerGateDeps.exec`.

A step's log file name now turns `:` into `-` as well as `/` (`test:int/example` writes `test-int-example.log`), since
actions/upload-artifact refuses a path with a colon and the CI job lost every log with it.

`stackra new service --data` writes full purpose sentences on the example `Note` model and its migration's `up`,
so a new app's `validate` (repo-checks doc-standard, ADR 0007) no longer flags them.

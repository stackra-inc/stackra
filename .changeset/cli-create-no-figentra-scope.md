---
"@stackra/cli": patch
---

`stackra create --scope @figentra` no longer writes `stackra.scope`, so `stackra new` in a new Figentra product keeps
naming members `@figentra/<key>-service-<name>` from the runway's product key (ADR 0349). Every other scope is written
as before.

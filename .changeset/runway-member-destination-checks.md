---
"@stackra/runway": minor
"@stackra/repo-checks": minor
---

A service member's own `environments.<env>.destinations.services` is now checked and followed (ADR 0542 decision 2,
STA-3559). `runway validate` and `stackra validate --repository` refuse a name that is not a service destination with
a driver (`checkServiceDestinations`; a misspelt `cloudfare-workers` used to make gen write nothing and the deploy skip
the service, silently), and refuse a `cloudflare-workers` line whose service the root's
`targets.cloudflare-workers.members` does not list by key or path, since no deploy would ship it. An own `compose` line
is a warning, as the root's is (`plannedServiceDestinations`). The secret sync follows the member's own destination
too: a service a member sends to Workers hands its secret names to the Workers provider while the root still sends the
rest to Encore, and the generated gateway's names stay with the services that make the Encore app.

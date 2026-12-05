---
"@stackra/cli": minor
---

`stackra dev --postgres <url>` (or `STACKRA_DEV_POSTGRES_URL`) runs a service's dev database on a Postgres server you
already run, with no Docker container (STA-3294). The URL is checked and every line that shows it hides the user part;
the quick doctor checks that the server answers instead of checking Docker; the session record keeps
`mode: "postgres"` and the server without user or password; and `stackra db` finds the app's database on that server
from the URL in `STACKRA_DEV_POSTGRES_URL`. The run stops before anything starts when a member selects a driver whose
dev backing is a container (naming the member), when the dev compose would start a container without `--no-infra`,
or when an engine daemon already runs with other database settings, which it would otherwise restart for every app on
the machine.

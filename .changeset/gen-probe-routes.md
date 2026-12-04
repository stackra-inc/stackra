---
"@stackra/gen": minor
"@stackra/runway": minor
"@stackra/app": patch
---

Every created app now answers the runtime's health probes. `stackra gen` writes `GET /healthz` and `GET /readyz` as
raw, public endpoints (`probeHealthz`, `probeReadyz`) in exactly one service of the app, answered by the server app's
own probe (`app.probe`) with `Cache-Control: no-store`, outside the request guards: 200 `{"status":"up"}` or 503
`{"status":"draining"}` on `/healthz`, each health check's status by name on `/readyz` (503 when one is down).
Before this, a created app answered 404 on both, so runway's verify, which polls `<origin>/readyz` after a deploy
when the environment names an origin, could not pass.

Paths are app-wide, so one service owns the routes: the app's only service, else the first service in
`pnpm-workspace.yaml`'s declared order. The root `runway.yaml` can name another with the new optional
`probes.service` (a member key; `@stackra/runway`'s root schema and `tools/schemas/runway-root.schema.json`). Gen
refuses a `probes.service` that names no service of the app (`probe_service_unknown`, listing the app's services) and
writes nothing. `@stackra/app`'s README and agent notes describe where the routes come from.

Also: the gen test of a member inside an existing app removes every workspace it writes under `.cache/`, so a
`stackra validate` after the tests no longer trips on the dangling link one case leaves.

---
"@stackra/gen": minor
"@stackra/runway": minor
"@stackra/app": minor
"@stackra/cli": patch
---

Every created app now answers the runtime's health probes. `stackra gen` writes `GET /healthz` and `GET /readyz` as
raw, public endpoints (`probeHealthz`, `probeReadyz`), answered by the server app's own probe (`app.probe`) with
`Cache-Control: no-store`, outside the request guards. Before this, a created app answered 404 on both, so runway's
verify, which polls `<origin>/readyz` after a deploy when the environment names an origin, could not pass.

A path is unique within one runtime app, so the routes have one owner per app: every standalone service serves its
own; in a host app (several members in one existing app) the first member by path does. The root `runway.yaml` can
hand a host app's routes to another member with the new optional `probes.service` (a snake-case member key;
`@stackra/runway`'s root schema and `tools/schemas/runway-root.schema.json`). Gen refuses a key that is no host-app
member (`probe_service_unknown`) or that two host apps share (`probe_service_ambiguous`), and a route already on
`/healthz` or `/readyz` in the owner's app, its own or a host app's hand-written one (`probe_path_taken`).

`@stackra/app`: `/readyz` now answers a bare `{"status":"ready"}` (200) or `{"status":"not_ready"}` (503) and no
longer names each dependency in the public body; the down checks' names are reported to the `ErrorReporter` as the
new `NotReadyError`, once each time the set of down checks changes. The checks run single-flight and a round is reused for `READINESS_CACHE_MS` (2 seconds), so a
caller looping the public route cannot multiply load on the dependencies. `ProbeAnswer.body` is typed to those status
words.

`@stackra/cli`: `stackra validate`'s `any` count no longer reads `.cache` folders or symbolic links, so a dangling
link a test leaves under a gitignored cache cannot crash it.

Also: the gen test of a member inside an existing app writes its workspaces inside its own per-run folder and removes
them, so a `stackra validate` after the tests no longer trips on the dangling link one case leaves, and two runs on one
checkout never delete each other's workspaces.

---
"@stackra/app": minor
"@stackra/gen": minor
"@stackra/media": patch
"@stackra/collaboration": patch
---

A raw `Controller` declares its guard (STA-3980 F1, the 9 December security audit). Before, gen served every
controller with `auth: false` and as an anonymous call, so one ran with no permission check and no tenant isolation
unless its author wrote both by hand.

- `Controller({ path, permission, actors? })`: the caller must be one of `actors` (default `[ActorKind.User]`) and hold
  the permission where it acts. The generated adapter (Encore and Workers) now calls the new `runController` from
  `@stackra/app/server` and `@stackra/app/worker`, which refuses an unlisted actor (401 for a visitor, 403 otherwise),
  resolves the caller's scope as for an action, asks the bound `AccessControl` (fails closed without one) and runs
  `handle` inside the call's `CallIsolation`, read-only for `GET` and `HEAD`.
- `Controller({ path, public: { reason } })`: the endpoint needs no session and checks its own credential; it runs as
  before. `RoomController` (`@stackra/collaboration`), `TusHookController` (`@stackra/media`) and gen's
  `InboundEventsController` and `InboundWebhooksController` declare `public`.
- Breaking: `Controller({ path })` alone no longer compiles, `stackra gen` refuses it with the new code
  `controller_unguarded` (also for both guards, or `actors` beside `public`), and `runController` refuses such a class
  403 at run time. See the 0.37 upgrade note.

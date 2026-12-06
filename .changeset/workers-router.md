---
"@stackra/app": patch
"@stackra/gen": patch
"@stackra/actions": patch
"@stackra/tenancy": patch
"@stackra/scope": patch
"@stackra/repo-checks": patch
---

Fill the Workers service runtime and gen's Workers emitters (ADR 0542, STA-3397, lane router).

`@stackra/app/worker`: `createWorkerService` boots once per isolate from the first invocation's bindings (Secrets Store
refs through `resolveWorkerEnv`, the running environment read fail-closed through `WORKER_PLATFORM`, Runway's values of
that environment), opens a request container and the invocation scopes per invocation, answers the version route and
the probes, runs the request guards before a WebSocket upgrade hook, and serves the route table through
`answerWorkerCall`, the Fetch form of the engine adapter over the same `serveGuardedCall`; `matchWorkerRoute` ranks a
literal segment over a parameter over a trailing wildcard; unrouted paths answer 404 or 405 with the ADR 0140
envelope; queue batches retry on a throw or an unknown queue; a failing Cron Trigger is reported and rethrown;
readiness runs its indicators inside the invocation scopes; after every invocation the buffering telemetry drivers
(`Tracer`, `Metrics`, `ErrorReporter` with `flush()`) are flushed through `ctx.waitUntil`. New:
`WORKER_PLATFORM`, `WorkerHandlerMissingError`, `WorkerSecretMissingError`, `WorkerServiceOptions.runway`.
`runningEnvironment` answers the environment a Worker settled at boot; the engine target reads `process.env` as before.

`@stackra/gen`: `emitWorkerFiles` writes the Workers wiring (`emitWiring(ir, "worker")`, only the candidates
`isWorkerLoadable` keeps), the Workers boot (`emitWorkerBoot`), the route table, the facts and the entry for a service an
environment sends to `cloudflare-workers` (`readWorkerTarget` sets `MemberIR.workers`, with the queue name prefix of the
member's Workers settings, so each queue handler is keyed by the name Runway deploys); the manifest records a driver's
`runtimes`; `workerDurableObjectsOf`, `workerConfigValues`, `workerResourceBindingsOf`, `WORKER_RESOURCE_BINDINGS` and
`WORKER_TARGET_DEFAULTS` read the selections from Runway's values. A service with no Workers environment gets exactly
the files it got before.

`@stackra/actions`, `@stackra/tenancy`, `@stackra/scope`: `AsyncContextStorageDriver`, `CallIsolationDriver` and
`PostgresScopeTreeDriver` declare `runtimes: ["node", "worker"]`, so a Workers service keeps them.

`@stackra/repo-checks`: the `worker-imports` rule (`checkWorkerImports`, `WORKER_NODE_BUILTINS`) keeps every
`src/worker/` file off Node-only modules and `./node` entries.

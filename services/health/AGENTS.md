# AGENTS — @figentra/service-health

The reference health service. Member at `services/health` (`tier:service`), in the programming model v3 shape: gen writes
the entry, the wiring and the Encore app into `.stackra/`; nobody writes `main.ts`. Read the README for the routes.

## Rules that fail the build

- No Encore file or import, no `main.ts`, no tool config: gen writes them into `.stackra/`.
- No `"sideEffects": false` in `package.json`. The generated Encore files import `./database` for its side effect
  (`provideDatabaseUrl`), and a bundler that honours the flag drops that import: the app then fails at boot with "no
  database url was provided". A service is an application, not a tree-shaken library.
- Never import another service; use its generated client or its events.
- No route on `/healthz` or `/readyz`: gen writes both probe routes and refuses a service's own (`probe_path_taken`).
  A readiness check is a `Driver(HealthIndicator)` in `src/modules/health/drivers/`, which gen binds as a contribution
  and the generated `/readyz` runs; its answer is bare (`ready` or `not_ready`), never a check's name or detail.
- A readiness check reports a failure as `down`; it never throws, and its detail names an error's class, never its
  message. The runtime also counts a throw and a check that outlasts `HEALTH_TIMEOUT_MS` as `down`.
- One declaration per file; each file sits in its kind's group folder under `src/modules/health/`.
- Versions are `catalog:<name>` or `workspace:*` only.
- `tsconfig.json` extends one `@stackra/typescript-config` preset and nothing else.

## Tasks

`pnpm turbo run <task> --filter=@figentra/service-health` — `build`, `typecheck`, `lint`, `test`, `test:coverage`,
`test:int`, `format`, `format:check`, `clean`. `test:coverage` runs the unit tier under the coverage floor (ADR 0182
decision 2), like every member with a unit tier, as the service template writes it. `stackra gen` needs no engine app key: the root runway's `providers.encore` block was removed
in 0.34.0 and gen refuses it. `stackra gen --manifests` writes only `stackra.manifest.json`; CI fails a committed manifest
that differs from what gen writes.

## PII

| Data | Where | Handling                                                                                                              |
| ---- | ----- | --------------------------------------------------------------------------------------------------------------------- |
| None | n/a   | Stores and receives no personal data. A probe carries no body, and its answer is `ready` or `not_ready`, never data. |

---
"@stackra/runway": minor
---

`stackra runway compose deploy <env>` ships Compose stacks to an SSH host (STA-3856, gap G1). A Compose stack is a
server that cannot run on Workers, such as ZITADEL with its own Postgres 17 on the ops host.

- The root runway declares the stacks under `targets.compose.hosts` and `targets.compose.stacks`. A host has an SSH
  alias, a folder and its own Docker networks. A stack has digest-pinned images, plain environment, secret names, named
  volumes, health checks, a tunnel route, a health timeout and how many revisions to keep.
- With no switch, or with `--names`, it prints the names and touches nothing. `--apply` reads each secret name from the
  vault, stores the revision on the host, runs `docker compose up --wait` and records the revision. If the revision is
  not healthy, the previous one runs again. `--rollback` steps back one good revision.
- A stack's `outputs` name a value a service writes once it runs, such as ZITADEL's first-instance token. After a
  healthy up, each output the vault does not hold yet is copied from its container into the vault by name
  (`STACKRA_ZITADEL_BOOTSTRAP_TOKEN` for the identity stage), never printed. The result lists them.
- A re-apply of an unchanged runway changes nothing. A secret value reaches the host only on the SSH session's standard
  input. It is never in an argument, a file Runway writes, or a log line.
- New ports: `ComposeHost` (`ssh` and `memory` drivers), `VaultReader` (`infisical` and `memory`; the outputs go
  through the existing `VaultWriter`) and `TunnelIngress`
  (`report` and `memory`). `deployCompose(plan, deps)`, `rollbackCompose`, `composeStackPlanOf` and
  `composeStackPlansOf` are exported from `@stackra/runway/node` for `stackra runway up`.

---
"@stackra/runway": minor
"@stackra/cli": minor
---

`stackra deploy` and `stackra promote` now ship to Compose (STA-3273, plan A16 and A17).

- `ComposeProviderDriver` is the `compose` deploy provider. Run `stackra deploy --env <env>` on the Docker host, from
  a checkout of the commit. It exports the build folder, builds the image, runs `compose up` and records the commit in
  `deploys.jsonl`. It then checks the deploy: the environment must run that commit, and every replica of the member
  that serves the probe routes must answer `/healthz` and `/readyz` on its published port the way gen's probe routes
  do. `stackra promote --to <env>` builds the promoted commit again for that environment, since the image holds the
  environment's address. The commit it promotes is read from this host's record, so when staging and production run
  on different hosts, pass `--sha`. Rollback runs a recorded up's images again. A target with a region or a dedicated
  deployment is refused, and so is a target of any kind but `services` (such as `web: compose`).
- With `secrets.sync: on-deploy`, `stackra deploy` syncs the services' secrets into Encore only when they ship to
  `encore-cloud`. A `compose` environment reads its secrets file on the host (`stackra runway compose secrets`).
- `stackra runway compose export [--env <env>]` is the build-folder export as a CLI step. It writes
  `.stackra/build/app/` from every `services/` folder with a `package.json`, through gen's exporter, or writes nothing
  and names each refusal.
- `compose` is a driven destination (`DRIVEN_TARGETS`). It has left `PLANNED_DESTINATIONS`, which is now empty, so
  `runway validate` no longer warns about it. A self-hosted environment still needs no region.
- `composeUp` takes an optional `sha` and records it. `composeExport` and the `ComposeExporter` type are exported from
  `@stackra/runway/node`, beside the driver.

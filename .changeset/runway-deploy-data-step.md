---
"@stackra/runway": minor
"@stackra/cli": minor
---

`stackra deploy --env <environment>` runs the environment's Figentra Data step first (ADR 0544 decision 8, STA-3842).

- Whenever the deploy ships services or Workers, each Figentra Data cluster that the root runway's
  `engine: figentra-data` resources name for the environment is a data target. It is planned against the live
  cluster, read only, and listed with the other targets: `<environment>/data/<cluster> → figentra-data`, then one
  line per change.
- A data change is written only with `--confirm <project>-<environment>`, typed by the owner (`--confirm pay-staging`);
  any other value is a usage error. Without it, a plan with changes stops the deploy before any write, and the rest
  ships only when the data plan is empty. A refused plan writes and ships nothing, with or without `--confirm`. A
  deploy to an environment that declares an approval (production) proves it before any cluster is read.
- The summary after a deploy starts with one line per data target, in the shape of the other targets:
  `<environment>/data/<cluster> <commit> <unchanged|applied|waiting|refused> (figentra-data: …)`.
- A dry run plans the data targets first and exits 1 on a refused data plan. Without the cluster's admin URL it lists
  the declared databases, roles and extensions instead. A real deploy checks every data target before it reads any
  cluster, and refuses when the job lacks a cluster's admin URL or the Hyperdrive driver a declared configuration
  needs.
- New exports: `dataTargetsOf`, `deployConfirmation` and the type `DataTarget` from `@stackra/runway`; `deployData`
  and the types `DeployDataOptions`, `DeployDataOutcome` and `DeployDataReport` from `@stackra/runway/node`.
  `runway data plan` prints the same lines as the deploy's data step.

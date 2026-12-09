---
"@stackra/runway": patch
---

The `runway data` step writes the Figentra Data logins into the vault environment `vaultLayoutOf` gives, the way
`runway identity apply` already does: `production` is `prod` and `preview` shares `staging`, where `runway vault ensure`
made the folders (STA-3858). Before, the data step used the runway environment's own name, so a production run wrote the
database secrets to a vault environment `production` that nothing creates, and the Workers read `prod`. The plan lines and
the migrator URL's hint name the same place. `readDataDeclaration` answers `vaultEnvironment` (from the parsed root runway
`deployData` hands it, or from the `vault` section of `runway.yaml`, which it checks), `DataDeclaration` carries it, and
`dataSpecsOf` takes it as an optional fourth argument. A root runway without a `vault` section keeps the runway
environment's name, so nothing changes for it.

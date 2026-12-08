---
"@stackra/runway": minor
---

Figentra Data (ADR 0544, proposed; STA-3616): Runway provisions a service's Postgres database on a self-hosted cluster
run by Pigsty, from configuration. A cluster file (`DATA_CLUSTER_SCHEMA`, defaults in `DATA_DEFAULTS`) declares the
servers, settings, extension allowlist, backups and maintenance window; a root runway resource with
`engine: figentra-data` and a `data` block (`DATA_DATABASE_SCHEMA`) declares each database. New `runway data` actions
plan, apply, drift, status, render (Pigsty inventory and OpenTofu inputs), import, rotate, archive, drop, migrate, seed,
switchover, failover-plan, drill and restore-plan. New ports `DatabaseCluster`, `DatabaseProvisioner`,
`HyperdriveConfigs` and `DatabaseBackups`, with `postgres`, `pigsty`, `pgbackrest`, `cloudflare-api`, `infisical` and
memory drivers, and `runDatabaseProvisionerConformance` for driver authors. Passwords are generated in the job, sent
to Postgres only as SCRAM verifiers and written blind to the vault; Hyperdrive caching is always off.

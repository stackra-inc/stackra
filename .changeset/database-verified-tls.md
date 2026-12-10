---
"@stackra/database": minor
"@stackra/gen": patch
---

A deployed service connects to Postgres with verified TLS (STA-3977, F8 of the 9 December security audit).
`DatabaseConfig` gains `environment`, read only from `STACKRA_ENVIRONMENT`, and `tls.rootCert`, the absolute path of
the cluster CA's PEM file. `PostgresDatabaseDriver.connect({ tls, environment })` applies them to the primary and to
each replica. In `preview`, `staging` and `production`, a connection string with no `sslmode` (which `pg` connects in
clear), or with `prefer`, `require` or `verify-ca`, is written as `sslmode=verify-full`. `disable`, `allow`,
`no-verify`, and `uselibpqcompat=true` with a weaker mode, fail boot with an error that never quotes the string. A
configured CA is added as `sslrootcert`. `dev` and `test` keep the string as given. The generated boot passes
`config.tls` and `config.environment` to `connect`.

Upgrade note (see the 0.38 note, Data, TLS and secrets): rerun `stackra gen`. A deployed service whose `DATABASE_URL` sets `sslmode=disable` or `no-verify` now
fails boot. Use a TLS endpoint, and set `config.database.tls.rootCert` (or `NODE_EXTRA_CA_CERTS`) to the CA that signed
the server's certificate.

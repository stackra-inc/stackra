---
"@stackra/runway": minor
---

Runway hardening from the 9 December security audit (STA-3977, F8 and F9).

- `dataRoleUrl` writes `sslmode=verify-full` for the migrator, app, ro and analytics roles. The Hyperdrive origin
  user (`hd`) keeps `require` until the cluster CA is uploaded to Cloudflare for it. `psqlConnector` always runs psql
  with `PGSSLMODE=verify-full` and `PGSSLROOTCERT` set to the URL's `sslrootcert`, or to Pigsty's `/etc/pki/ca.crt`.
  It refuses an admin URL with `sslmode=disable`, `allow` or `prefer`.
- `runway principals` revokes replaced keys. Once a caller account's newest key is
  `SERVICE_PRINCIPAL_SETTINGS.revokeReplacedAfterHours` (24) old, an applied run revokes every older key. A run
  inside that window says when they go. The `ServiceAccounts` port gains `listKeys` and `revokeKey`, which the ZITADEL
  and memory drivers implement. New type: `ServiceAccountKeyInfo`.
- `INFISICAL_API_URL` must be `https://`. Plain `http://` is accepted only for a loopback host. The vault writer, and
  the vault provisioner when it falls back to that variable, refuse anything else before the first request. The new
  `vaultApiBase` check does this.

Upgrade note (see the 0.38 note, Data, TLS and secrets): a custom `ServiceAccounts` driver must implement `listKeys` and `revokeKey`. A job whose
`INFISICAL_API_URL` is plain http must point at the vault's https address. Role URLs rotated from now on read
`sslmode=verify-full`, so a libpq client of those URLs needs the cluster CA (`PGSSLROOTCERT` or `~/.postgresql/root.crt`).

---
"@stackra/access-log": patch
---

The Postgres write audit and access log can append on a real database (STA-1583). Both `PostgresAuditTrailDriver` and
`PostgresAccessLogSinkDriver` read their chain's head with `find({}, { orderBy: { sequence: "desc" }, limit: 1 })`
instead of `findOne({}, ...)`, which MikroORM 7 refuses with "You cannot call 'EntityManager.findOne()' with empty
'where' parameter". Before, on Postgres every audited action threw, so a deployment that bound the `postgres` audit
trail (required since actions refuse to run unaudited) could not run an action; and every logged read lost its access
record (`access_log_write_failed`), or was refused for a class that fails closed. No migration and no schema change:
the query is the only difference, and the stored chain is unchanged.

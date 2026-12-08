/**
 * Stackra file contract:
 * Purpose: `DATA_SERVER_PARAMETERS`, the allowlist of Postgres server parameters a cluster file's
 *          `settings.overrides` may set (ADR 0544 decision 5), each with the context its new value needs: `reload`
 *          (Patroni reloads it) or `restart` (it waits for a Patroni scheduled restart in the maintenance window).
 *          The groups: memory, connections, WAL and replication, logging, autovacuum, and the five timeouts as
 *          server defaults.
 * Boundary: data only. The context here is the planning fallback: when a cluster is live, `planData` prefers the
 *           context `pg_settings` reports. Adding a name is a reviewed change to this list (configuration, not code);
 *           `DATA_CLUSTER_SCHEMA` refuses any other name.
 * Runtime: isomorphic
 * Governing contract: ADR 0544 (decisions 5 and 8; proposed, STA-3616).
 */

/** When a new value of a parameter takes effect. */
type ParameterContext = "reload" | "restart";

/** Every parameter an override may name, with its context. */
export const DATA_SERVER_PARAMETERS: Readonly<Record<string, ParameterContext>> = Object.freeze({
  // Memory.
  shared_buffers: "restart",
  work_mem: "reload",
  maintenance_work_mem: "reload",
  effective_cache_size: "reload",
  // Connections.
  max_connections: "restart",
  superuser_reserved_connections: "restart",
  // WAL and replication (wal_level logical is fixed at creation, ADR 0544 decision 1).
  wal_level: "restart",
  max_wal_size: "reload",
  min_wal_size: "reload",
  archive_timeout: "reload",
  wal_compression: "reload",
  max_slot_wal_keep_size: "reload",
  max_replication_slots: "restart",
  max_wal_senders: "restart",
  // Logging.
  log_min_duration_statement: "reload",
  log_connections: "reload",
  log_disconnections: "reload",
  log_lock_waits: "reload",
  log_temp_files: "reload",
  // Autovacuum.
  autovacuum: "reload",
  autovacuum_max_workers: "reload",
  autovacuum_naptime: "reload",
  autovacuum_vacuum_scale_factor: "reload",
  autovacuum_analyze_scale_factor: "reload",
  autovacuum_vacuum_cost_limit: "reload",
  autovacuum_vacuum_cost_delay: "reload",
  autovacuum_freeze_max_age: "restart",
  // Timeouts, as server defaults (each role sets its own in its database, ADR 0544 decision 6).
  statement_timeout: "reload",
  lock_timeout: "reload",
  idle_in_transaction_session_timeout: "reload",
  idle_session_timeout: "reload",
  transaction_timeout: "reload",
});

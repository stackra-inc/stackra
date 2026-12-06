/**
 * Stackra file contract:
 * Purpose: `DATABASE_FROZEN_MIGRATIONS_LOCK_CODEMOD`, 0.34.0: locked migrations are frozen by a SHA-256 lock in each service manifest.
 * Boundary: data only; a note with the manual step (`stackra gen` runs last in every upgrade).
 * Runtime: node
 * Governing contract: ADR 0199 (decision 2); ADR 0013 (decision 5); STA-145; changeset frozen-migrations-lock (72b14d3).
 */
import type { UpgradeCodemod } from "#node/upgrade/types/upgrade-codemod.type";

/** Locked migrations are frozen. */
export const DATABASE_FROZEN_MIGRATIONS_LOCK_CODEMOD: UpgradeCodemod = {
  id: "database-frozen-migrations-lock",
  version: "0.34.0",
  title: "Locked migrations are frozen by a SHA-256 lock in each service's manifest",
  note: "stackra gen writes a migrations section to each service's stackra.manifest.json (each compiled migration's id and SHA-256, in apply order) and from then on refuses a locked migration that compiles to other SQL (migration_locked_changed), is gone (migration_locked_missing), has an unlocked one before it (migration_lock_gap) or a malformed section (migration_lock_malformed). Run stackra gen in each service with migrations and commit its stackra.manifest.json; until then stackra gen --check reports it stale. To change a locked migration no environment has applied, remove its entry from migrations by hand and run stackra gen again.",
  source: "72b14d3, ADR 0159, STA-2160",
};

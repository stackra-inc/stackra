/**
 * Stackra file contract:
 * Purpose: `DatabaseRunner`, the one seam the `db:*` commands call: `migrate`, `rollback`, `status` and `seedState`
 *          over the runner functions of this entry, so a command takes it through its constructor and a test hands it a
 *          fake.
 * Boundary: delegates and adds nothing but `status`, the applied flag of each compiled file, and the configured
 *           `database.hyperdrive.pooledHosts`, which every session it opens refuses (`assertDirectConnection`, ADR 0542
 *           decision 3); every refusal (forward-only environments, a dirty version, an edited file, a pooled
 *           connection) is the runner function's own. Connects through `DATABASE_DIRECT_URL`, never an argument.
 * Runtime: node
 * Governing contract: STA-1731 spec FR-001; ADR 0159; ADR 0396 (decision 1); ADR 0473 (decision 3); ADR 0542 (decision 3).
 */
import { Service } from "@stackra/container";

import type { DatabaseConfig } from "#config/database.config";
import type { seedState as SeedState } from "#node/functions/seed-state.function";

/** The target of a runner call: the member's folder and the runway environment. */
type Target = { readonly cwd: string; readonly environment: string };

/** The target of a migrate run: also the release it applies, which the contract steps' release gates compare. */
type MigrateTarget = Target & { readonly release?: string };

/**
 * Runs the migration and seed functions for the console.
 *
 * @example
 * const { applied } = await runner.migrate({ cwd: ".", environment: "dev" });
 */
export class DatabaseRunner extends Service {
  /**
   * The pooled host suffixes every session refuses (`database.hyperdrive.pooledHosts`); `undefined` without a config,
   * so the session falls back to the shipped default.
   */
  private readonly pooledHosts: readonly string[] | undefined;

  /**
   * @param config - the database config, whose `hyperdrive.pooledHosts` the sessions refuse (ADR 0542 decision 3);
   *                 optional, so a runner built without one (a test, an older wiring) keeps the shipped default.
   */
  constructor(config?: DatabaseConfig) {
    super();
    this.pooledHosts = config?.hyperdrive.pooledHosts;
  }

  /** Applies the pending migrations; see `migrate`. */
  async migrate(target: MigrateTarget): Promise<{ readonly applied: readonly string[] }> {
    // Imported on use: the runner is a wiring binding, and a static import would load the migration runner (and its
    // session) into every test setup of the package, ahead of a test's own mock of it.
    const { migrate } = await import("#node/functions/migrate.function");
    return migrate({ ...target, ...this.hosts() });
  }

  /** Reverts the last migration; see `rollback`. */
  async rollback(target: Target): Promise<{ readonly reverted: readonly string[] }> {
    const { rollback } = await import("#node/functions/rollback.function");
    return rollback({ ...target, ...this.hosts() });
  }

  /** The recorded version, its dirty flag and whether each compiled file is applied. */
  async status(cwd: string): Promise<{
    readonly version: number;
    readonly dirty: boolean;
    readonly migrations: readonly { readonly name: string; readonly applied: boolean }[];
  }> {
    const { openMigrationSession } =
      await import("#node/functions/open-migration-session.function");
    return openMigrationSession(
      cwd,
      async (session) => {
        const current = await session.state();
        return {
          ...current,
          migrations: session.files.map((file) => ({
            name: file.name,
            applied: file.version <= current.version,
          })),
        };
      },
      this.pooledHosts,
    );
  }

  /** The stored records of `pack`; see `seedState`. */
  async seedState(
    target: Target & { readonly pack: string },
  ): Promise<Awaited<ReturnType<typeof SeedState>>> {
    const { seedState } = await import("#node/functions/seed-state.function");
    return seedState({ ...target, ...this.hosts() });
  }

  /** The configured pooled hosts as a runner option, or nothing so the session takes the shipped default. */
  private hosts(): { readonly pooledHosts?: readonly string[] } {
    return this.pooledHosts === undefined ? {} : { pooledHosts: this.pooledHosts };
  }
}

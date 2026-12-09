/**
 * Stackra file contract:
 * Purpose: `PostgresSettingValueStoreDriver`, the server's `SettingValueStore`: reads `settings.stored_settings`
 *          through `StoredSettingService` and hands each row on as a layer naming its holder; a write runs the shared
 *          lock check against the rows above its holder, then stores; a remove drops paths from the holder's row.
 * Boundary: reads and writes in the caller's transaction and scope session; the node chain comes from the target's
 *           node or the session's, never from request input. It adds no filter beyond the ancestor chain. It lists
 *           `worker` in `runtimes` (ADR 0542 decision 5): it reaches Postgres only through the model service
 *           (`Database`, on Hyperdrive on Workers) and imports no Node built-in, so a Workers environment that selects
 *           it (`settings.store: postgres`) is not refused by gen (STA-3883).
 * Runtime: node
 * Governing contract: ADR 0213 (decisions 1 and 2); ADR 0327 (decisions 3 and 9); ADR 0142 (drivers behind a port);
 *                     ADR 0294 (decision 16); ADR 0542 (decision 5).
 */
import { Driver } from "@stackra/container";

import { SettingValueStore } from "#contracts/index";
import type { SettingLayer, SettingTarget, SettingValue } from "#contracts/index";
import { refuseLockedPaths } from "#core/functions/refuse-locked-paths.function";
import type { StoredSetting } from "#node/models/stored-setting.model";
import type { StoredSettingService } from "#node/services/stored-setting.service";

/** The layer of one row, named by its node path or `user:<id>`. */
const layerOf = (row: StoredSetting): SettingLayer => ({
  values: row.values,
  locked: row.locked,
  holder: row.userId === null ? (row.scopePath ?? "") : `user:${row.userId}`,
});

/** Whether `row` is the target's own: its user's row, else its node's. */
const isOwn = (row: StoredSetting, target: SettingTarget): boolean =>
  target.user === undefined
    ? row.userId === null && row.scopePath === target.scope?.path
    : row.userId === target.user;

/**
 * The store over the stored settings table.
 *
 * @example
 * await database.withScope(scope, () => new SettingsReader(store).get(OrdersSettings));
 */
export class PostgresSettingValueStoreDriver extends Driver(SettingValueStore, {
  runtimes: ["node", "worker"],
}) {
  /** The table's service. */
  private readonly settings: StoredSettingService;

  /**
   * @param settings - the table's service.
   */
  constructor(settings: StoredSettingService) {
    super();
    this.settings = settings;
  }

  /** The layers of `group` that apply at `target`, outermost first. */
  async layers(group: string, target: SettingTarget): Promise<readonly SettingLayer[]> {
    return (await this.settings.chainOf(group, target)).map(layerOf);
  }

  /** Sets each path of `values` in the target's own layer. */
  async write(
    group: string,
    target: SettingTarget,
    values: Readonly<Record<string, SettingValue>>,
    locked?: readonly string[],
  ): Promise<void> {
    const above = (await this.settings.chainOf(group, target)).filter((row) => !isOwn(row, target));
    refuseLockedPaths(above.map(layerOf), Object.keys(values));
    await this.settings.store(group, target, values, locked);
  }

  /** Removes each of `paths` from the target's own layer, so it inherits again. */
  async remove(group: string, target: SettingTarget, paths: readonly string[]): Promise<void> {
    await this.settings.drop(group, target, paths);
  }
}

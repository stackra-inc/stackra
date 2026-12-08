/**
 * Stackra file contract:
 * Purpose: `runInSharedSession(em, work)`, a `requiresNew` transaction on a database that serves one session
 *          (`sharesSession`, the local `stackra dev` run on PGlite; STA-3793): `work` runs in a savepoint of the
 *          running transaction of `em`, on its connection, instead of in a transaction on a second connection that
 *          PGlite would make wait on the first one forever. The running transaction's row-security settings (scope,
 *          tenant, owner, workspace) are the same ones the savepoint starts with, as `requiresNew` replays them; any
 *          `app.*` setting `work` changes (a store's own transaction-local tenant) is put back once it ends, since a
 *          released savepoint keeps them and the caller's transaction would otherwise run on with `work`'s tenant.
 * Boundary: dev only by construction: only a database in `SHARED_SESSIONS` reaches here. What differs from a real
 *           `requiresNew`, accepted for a local dev run: `work`'s writes commit with the caller's transaction (a caller
 *           that rolls back takes them back too), and isolation, read-only, retry and the per-transaction timeouts of
 *           the call do not apply (a savepoint takes none of them; the caller's apply). A failing `work` rolls back to
 *           its savepoint and rethrows its own error; a failure putting the settings back never replaces it.
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (decision 3); ADR 0136 (decision 2); ADR 0327 (decisions 3 and 5: the settings);
 *                     STA-3793.
 */
import { TransactionPropagation } from "@mikro-orm/core";
import type { EntityManager } from "@mikro-orm/postgresql";

import { readRowSecuritySettings } from "#core/functions/read-row-security-settings.function";
import { replayRowSecuritySettings } from "#core/functions/replay-row-security-settings.function";
import type { RowSecuritySetting } from "#core/types/row-security-setting.type";

/**
 * Runs `work` in a savepoint of the running transaction of `em`, with its row-security settings put back after.
 *
 * @param em - the caller's entity manager, inside a transaction of a shared-session database.
 * @param work - the work, handed the savepoint's entity manager.
 * @throws whatever `work` throws, after its savepoint rolled back.
 * @example
 * if (requiresNew === true && sharesSession(em)) return runInSharedSession(em, () => work());
 */
export async function runInSharedSession<T>(
  em: EntityManager,
  work: (trx: EntityManager) => Promise<T>,
): Promise<T> {
  const before = await readRowSecuritySettings(em);
  let answer: T;
  try {
    answer = await em.transactional((trx) => work(trx as EntityManager), {
      propagation: TransactionPropagation.NESTED,
    });
  } catch (error) {
    // the savepoint rolled back with its settings; put them back anyway, but report the work's own error
    await restoreSettings(em, before).catch(() => undefined);
    throw error;
  }
  // a released savepoint keeps the work's set_config values: put the caller's back before it runs on
  await restoreSettings(em, before);
  return answer;
}

/**
 * Sets every `app.*` setting of the running transaction back to `before`: a setting `work` changed takes its value
 * from before, and one it added is cleared to `''`, which every policy reads as unset. Nothing changed, no statement.
 */
async function restoreSettings(
  em: EntityManager,
  before: readonly RowSecuritySetting[],
): Promise<void> {
  const after = new Map((await readRowSecuritySettings(em)).map((row) => [row.name, row.setting]));
  const wanted = new Map(before.map((row) => [row.name, row.setting]));
  const changed: RowSecuritySetting[] = [];
  for (const [name, setting] of wanted)
    if (after.get(name) !== setting) changed.push({ name, setting });
  for (const [name, setting] of after)
    if (!wanted.has(name) && setting !== "") changed.push({ name, setting: "" });
  await replayRowSecuritySettings(changed, (sql, params) => em.execute(sql, params));
}

/**
 * Stackra file contract:
 * Purpose: `runDetachedStep(steps, root, step, work)`, `Database.runDetached` of a MikroORM-backed driver: `work` runs
 *          with `step` as the running detached step (in `steps`) on a fresh fork of `root` as the transaction context,
 *          so neither it nor a step it opens joins the call's committed transaction, which MikroORM keeps in the
 *          context. Shared by the Postgres (`./node`) and Hyperdrive (`./worker`) drivers.
 * Boundary: each driver passes its own `steps` store, so a detached step is never another database's.
 * Runtime: node
 * Governing contract: ADR 0097 (MikroORM only here); ADR 0327 (decision 3: the transaction context).
 */
import type { AsyncLocalStorage } from "node:async_hooks";

import { TransactionContext } from "@mikro-orm/core";
import type { EntityManager } from "@mikro-orm/postgresql";
import type { DetachedStep } from "@stackra/actions/contracts";

/**
 * Runs `work` as detached step `step`, outside the running transaction.
 *
 * @example
 * return runDetachedStep(this.detachedSteps, this.orm.em, step, work);
 */
export function runDetachedStep<T>(
  steps: AsyncLocalStorage<DetachedStep>,
  root: EntityManager,
  step: DetachedStep,
  work: () => Promise<T>,
): Promise<T> {
  return steps.run(step, () => TransactionContext.create(root.fork(), work));
}

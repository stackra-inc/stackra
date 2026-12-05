/**
 * Stackra file contract:
 * Purpose: the `DecisionStore` port: where the assistant server keeps each issued decision's binding, shared by every
 *          server instance, so a press on another replica, after a restart or after a Durable Object eviction finds
 *          the same binding, and `claim` uses a token up exactly once across all of them.
 * Boundary: an abstract class that is its own token, keyed `ai.DecisionStore`, in the manner of `@stackra/actions`'
 *           `RateLimitStore` and `@stackra/app`'s `EdgeNonceStore`. `claim` must be atomic: of two concurrent claims
 *           of one token exactly one wins. The memory driver in `.` serves one process and tests; a host with several
 *           instances binds a shared driver (a cache or a table). A miss is never fatal: the server re-issues the
 *           binding of a run still parked (`RunStore.parked`) when its thread reconnects.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 23 and 24); ADR 0217 (decision 2: shared stores behind ports).
 */
import { Port } from "@stackra/contracts";

import type { DecisionBinding } from "#contracts/types/decision-binding.type";

/**
 * Keeps decision bindings for every server instance.
 *
 * @example
 * await decisions.put(binding);
 * if (await decisions.claim(binding.request.token)) await runtime.resume(binding.runId, decision);
 */
export abstract class DecisionStore extends Port {
  /** Type-only port key, so `DriverName<DecisionStore>` narrows to this port's drivers. */
  declare readonly "~key": "ai.DecisionStore";

  /** Stores `binding` unless its token already has one (the first issue wins). */
  abstract put(binding: DecisionBinding): Promise<void>;

  /** The binding of `token`, used or not; `undefined` when none is stored. */
  abstract get(token: string): Promise<DecisionBinding | undefined>;

  /** Uses `token` up; false when it was already used (or never stored). Atomic. */
  abstract claim(token: string): Promise<boolean>;

  /** True when `token` was used up. */
  abstract isUsed(token: string): Promise<boolean>;

  /** The thread's unused bindings, oldest first. */
  abstract forThread(threadId: string): Promise<readonly DecisionBinding[]>;

  /** Drops every binding of the thread (a closed or erased thread). Idempotent. */
  abstract forget(threadId: string): Promise<void>;
}

/**
 * Stackra file contract:
 * Purpose: `HyperdriveDatabaseOptions`, what `HyperdriveDatabaseDriver.connect` takes once per isolate: the Hyperdrive
 *          binding name, the per-transaction timeouts, the entities and subscribers, the query observers and debug.
 * Boundary: a type only. No pool options: Hyperdrive pools, and a Worker opens one connection per invocation. No
 *           replicas yet. Timeouts are applied with `set local` in each transaction, never as session startup options,
 *           because Hyperdrive keeps no session state (ADR 0542 decision 3).
 * Runtime: worker
 * Governing contract: ADR 0542 (decision 3); ADR 0327.
 */
import type { EntitySchema, EventSubscriber } from "@mikro-orm/core";

import type { QueryObserver } from "#contracts/ports/query-observer.port";
import type { SessionTimeouts } from "#core/types/session-timeouts.type";

/** How the Hyperdrive database connects. */
export interface HyperdriveDatabaseOptions {
  /** The Hyperdrive binding name (`database.hyperdrive.binding`). */
  readonly binding: string;

  /** The statement, lock and idle-in-transaction timeouts, set per transaction. */
  readonly timeouts?: SessionTimeouts;

  /** The entities; absent takes the registered ones (with gen's prebuilt metadata cache). */
  readonly entities?: readonly EntitySchema[];

  /** The ORM event subscribers. */
  readonly subscribers?: readonly EventSubscriber[];

  /** The query observers (slow query, N+1). */
  readonly observers?: readonly QueryObserver[];

  /** Logs every statement (never its bound values). */
  readonly debug?: boolean;
}

/**
 * Stackra file contract:
 * Purpose: `QueryOptions`, what `Query({...})` takes: the written key, the actors, the permission when the stem
 *          differs, the API area, interceptors, the surfaces (`endpoint`, `tool`, `intent`), the `cache` profile and the
 *          offline `replica`, and `reads`: whether `handle` reads a database replica (with the caller's read-your-writes
 *          window kept by `ReplicaReads`) and the most replica lag it tolerates (`maxLag`), and the analytics event each call
 *          writes (`analytics`), and the most statements a call may run (`queryBudget`).
 * Boundary: a type only. A query changes no state, so it takes no preconditions, idempotency, job or offline option;
 *           `tool` is on by default (queries are MCP tools under the caller's permissions).
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decisions 16, 20 and 21); ADR 0305 (rules 28 and 31); ADR 0155 (queries are MCP tools);
 *                     ADR 0338 (decision 3: replicas); ADR 0057 (decision 6: read replica), STA-1504 (`reads`), STA-1464
 *                     (`maxLag`, the lag guard).
 */
import type { AnyClass } from "@stackra/container";
import type { ActorKind, ApiArea } from "@stackra/contracts";

import type { Interceptor } from "#core/bases/interceptor.base";
import type { CallAnalytics } from "#core/types/call-analytics.type";
import type { CallDataClass } from "#core/types/call-data-class.type";
import type { EntitlementOption } from "#core/types/entitlement-option.type";
import type { EndpointOptions } from "#core/types/endpoint-options.type";
import type { QueryCache } from "#core/types/query-cache.type";
import type { QueryReplica } from "#core/types/query-replica.type";
import type { ActionPublic } from "#core/types/action-public.type";

/** The options of a query. */
export interface QueryOptions {
  /** `<model>.<name>` in snake_case (`order.list`, `points.stats_today`), written once. */
  readonly key: string;

  /** Reachable with an API key (an `api_client` caller), with the scopes it must hold (ADR 0278); absent: never. */
  readonly public?: ActionPublic;

  /** The actor kinds that may call it; any other is refused (`forbidden`). */
  readonly actors: readonly ActorKind[];

  /** A `Permissions` static (`ProductPermissions.read`) when the permission's class stem differs from the model. */
  readonly permission?: unknown;

  /** The major version, a whole number from 1; `1` when absent. */
  readonly version?: number;

  /** The API area its endpoint and rate-limit bucket belong to; `ApiArea.App` when absent. */
  readonly area?: ApiArea;

  /** Wrappers around the whole call, the first outermost. */
  readonly interceptors?: readonly AnyClass<Interceptor>[];

  /**
   * A `GET` route override (or `POST` for a read whose input travels as a body, such as a preview or a quote; it
   * stays a read-only query, STA-2942), or `false` for no endpoint; derived from the key when absent.
   */
  readonly endpoint?: EndpointOptions | false;

  /**
   * The data class it handles (`DataClassification.Financial`, or a product's `DataClass` class); gen records its key,
   * and the AI gateway keeps a run that calls it in region when the tenant's policy says so. None when absent.
   */
  readonly dataClass?: CallDataClass;

  /** Expose it as an MCP tool; on when absent. */
  readonly tool?: boolean;

  /** Let the intent router and the palette start it, with phrases from the lang files. */
  readonly intent?: boolean;

  /** Serve results from cache for a time, invalidated by events. */
  readonly cache?: QueryCache;

  /** Hold it on clients as a bounded replica, refreshed by change cursor; not available offline when absent. */
  readonly replica?: QueryReplica;

  /**
   * Where `handle` reads: `"replica"` runs it on a database read replica through `ReplicaReads`, except inside the
   * caller's read-your-writes window after its own write; `"primary"` (the default) always reads the primary. Not the
   * offline `replica` above.
   */
  readonly reads?: "primary" | "replica";

  /**
   * The most replica lag the query tolerates whenever it reads a replica (by its `reads`, or because configuration moves
   * it there), as a duration (`"2s"`): a replica further behind the primary is not used for it, and the call reads the
   * primary. The `ReplicaReads` driver's default when absent (`DatabaseConfig.replicaReads.maxLag`).
   */
  readonly maxLag?: string;

  /**
   * The most database statements one call's `handle` may run (`QueryBudget` counts them): above it the call is
   * reported with its key, a warning in production and a failure in strict mode. No count limit when absent; a
   * statement shape repeated past the configured limit (an N+1 loop) is reported either way.
   */
  readonly queryBudget?: number;

  /** The plan entitlement or entitlements a call needs; gen lists the call in each one's `gates` (ADR 0215). */
  readonly entitlement?: EntitlementOption;

  /**
   * The analytics event each call writes as `analytics.tracked.v1` when its consent grants `analytics`: `true` for
   * `action.called` (every outcome), or an `AnalyticsEvent` class (a successful call only).
   */
  readonly analytics?: CallAnalytics;
}

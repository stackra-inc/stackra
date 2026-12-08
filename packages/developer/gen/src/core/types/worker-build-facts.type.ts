/**
 * Stackra file contract:
 * Purpose: `WorkerBuildFacts`, the shape of `.stackra/worker/stackra-worker.json`, the facts gen hands Runway for a
 *          Workers service: the entry module, the compatibility flags it needs, the queues it produces to and consumes,
 *          the Cron Triggers, the Durable Object classes, the Hyperdrive database and its migrations folder, the R2
 *          buckets and KV namespaces its selected drivers bind, the secret names and the probe and version names.
 * Boundary: a type only; Runway validates the file with its mirror `WORKER_BUILD_FACTS_SCHEMA` (Runway never imports
 *           gen). Facts are names and shapes, never ids or values: Runway's settings turn each binding into a wrangler
 *           block with its id from the job environment (ADR 0542 decision 2).
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (decisions 2, 3 and 4); ADR 0519 (amended by 0542: a generated service's bindings).
 */

/** The Workers facts of one service. */
export interface WorkerBuildFacts {
  /** The facts format; Runway refuses another. */
  readonly version: 1;

  /** The member key (`example`). */
  readonly member: string;

  /** The entry module, relative to the member root (`.stackra/entry/worker.ts`). */
  readonly main: string;

  /** The compatibility flags the bundle needs (`nodejs_compat`). */
  readonly compatibilityFlags: readonly string[];

  /** Each queue: its name, its producer binding, whether this Worker consumes it, and what it carries. */
  readonly queues: readonly {
    readonly name: string;
    readonly binding: string;
    readonly consume: boolean;
    readonly carries: "jobs" | "events";
  }[];

  /** Each Cron Trigger expression and what it runs (`tick`, `fire:<key>`, `relay`). */
  readonly crons: readonly { readonly cron: string; readonly runs: string }[];

  /** Each Durable Object binding with its class and the module that exports it. */
  readonly durableObjects: readonly {
    readonly binding: string;
    readonly className: string;
    readonly from: string;
  }[];

  /** The Hyperdrive binding of the service database and its compiled migrations folder. */
  readonly database?: { readonly binding: string; readonly migrations: string };

  /** The R2 bucket bindings the selected drivers read. */
  readonly buckets: readonly { readonly binding: string }[];

  /** The KV namespace bindings the selected drivers read. */
  readonly kv: readonly { readonly binding: string }[];

  /** Every secret name the service reads (`@Secret`), for Worker secrets or the Secrets Store. */
  readonly secrets: readonly string[];

  /**
   * The HTTP routes the Worker serves, as its route table matches them (`emitWorkerRoutes`): an action or query's
   * method and path with its key and whether it admits the anonymous actor, then each controller under `*` (a
   * controller answers every method and authenticates for itself). The product's API gateway builds its route table
   * from them (STA-3827), so an unknown path is a 404 and a wrong method a 405 before any service is called.
   */
  readonly routes: readonly {
    readonly method: string;
    readonly path: string;
    readonly endpoint: string;
    readonly anonymous: boolean;
  }[];

  /** The probe paths Runway's smoke checks read. */
  readonly probes: { readonly health: string; readonly ready: string };

  /** The version proof names. */
  readonly versionProof: {
    readonly binding: string;
    readonly header: string;
    readonly route: string;
  };
}

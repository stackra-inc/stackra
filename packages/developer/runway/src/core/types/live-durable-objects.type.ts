/**
 * Stackra file contract:
 * Purpose: `LiveDurableObjects`, what Cloudflare reports of one Worker's Durable Objects before a deploy: the migration
 *          tag it last applied (the Worker script's `migration_tag`) and the classes that already have a namespace
 *          bound to it. `durableObjectMigrationsOf` orders a generated service's migrations from it so wrangler applies
 *          exactly the classes that are new, and a deploy whose classes are all live keeps its gradual rollout.
 * Boundary: a type only; the Workers provider reads it with a read-only API call. An absent value means "a Worker
 *           that was never deployed": no tag and no class.
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (decisions 2 and 4); ADR 0519 (decision 3: a migrating Worker deploys at 100%).
 */

/** The live Durable Object state of one Worker. */
export interface LiveDurableObjects {
  /** The last migration tag the Worker applied, or `undefined` when it applied none. */
  readonly tag?: string | undefined;

  /** The Durable Object classes that have a namespace bound to the Worker. */
  readonly classes: readonly string[];
}

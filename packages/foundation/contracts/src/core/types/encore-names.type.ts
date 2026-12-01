/**
 * Stackra file contract:
 * Purpose: `EncoreNames`, the `encore` section of `defineService`: the names an existing Encore app already uses, so a
 *          service converted to Stackra keeps them (its service, its database, each topic, subscription, CronJob,
 *          its cache cluster and keyspaces, each bucket and each secret) instead of the derived ones, and the root of
 *          its derived endpoint paths.
 * Boundary: a type only; static data. Each map is keyed by the resource subject gen records in the manifest's
 *           `encore.resources` (an event wire name, `queue.<name>`, a locked action key, ...); gen refuses a key that
 *           names no resource of the service (`encore_name_unknown`) and a name Encore would refuse
 *           (`encore_name_invalid`). Once written, a name is locked in the manifest like any identity.
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decisions 20 and 22: locked identities and `@Renamed`); ADR 0091 (the generated Encore
 *                     app); STA-2933; STA-2935 (the cache cluster and keyspaces, buckets and secrets); STA-2949 (the app's
 *                     own keyspaces).
 */
import type { EncoreAppKeyspace } from "#core/types/encore-app-keyspace.type";
import type { EncoreCluster } from "#core/types/encore-cluster.type";

/** The Encore names a service adopts from an existing Encore app. */
export type EncoreNames = {
  /** The Encore service name (`new Service(name)`); the member key when absent. */
  readonly service?: string;
  /** The `SQLDatabase` name; the snake_case member key when absent. */
  readonly database?: string;
  /**
   * The root of every derived endpoint path, in place of `/<area>` (`"/commerce"` puts `order.cancel` on
   * `/commerce/orders/:orderId/cancel`), so the routes match the ones the existing app serves.
   */
  readonly paths?: { readonly prefix: string };
  /** Topic names by subject: an integration event's wire name (`orders.order.paid.v1`) or `queue.<name>`. */
  readonly topics?: Readonly<Record<string, string>>;
  /**
   * Subscription names by subject: a consumed event's wire name, `relay <wire name>` for the relay, or
   * `queue.<name>` for a queue's worker.
   */
  readonly subscriptions?: Readonly<Record<string, string>>;
  /** CronJob ids by subject: a cron action's locked key (`billing.invoice.send_reminders@1`) or `scheduler-schedules`. */
  readonly crons?: Readonly<Record<string, string>>;
  /**
   * The `CacheCluster` of the `encore` cache driver (runway `config.cache.driver: encore`): an existing cluster's name
   * with its eviction policy, or with `declared: "elsewhere"` when the app declares it once for several services;
   * `<member>-cache` with `allkeys-lru` when absent.
   */
  readonly cluster?: EncoreCluster;
  /**
   * Cache keyspace key patterns by subject: `cache.entries` (a `StringKeyspace`) and `cache.sets` (a
   * `StringSetKeyspace`), each with exactly one `:key` segment (`"academorix/entries/:key"`); and, under any other
   * subject, a keyspace the app declares itself (`{ name, cluster, declared: "elsewhere" }`), kept beside the
   * generated cache on the cluster it names and locked, never declared by gen (STA-2949).
   */
  readonly keyspaces?: Readonly<Record<string, string | EncoreAppKeyspace>>;
  /** Bucket names by subject: a bucket's key (`catalogue.product_images`). */
  readonly buckets?: Readonly<Record<string, string>>;
  /**
   * Encore secret names by subject, a `@Secret` name (`STRIPE_SECRET_KEY`): the Encore secret that holds its value
   * (`"StripeSecretKey"`), so the values an existing app already set are read without setting them again.
   */
  readonly secrets?: Readonly<Record<string, string>>;
};

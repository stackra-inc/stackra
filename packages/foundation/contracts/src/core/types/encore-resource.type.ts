/**
 * Stackra file contract:
 * Purpose: `EncoreResource`, one row of a service manifest's `encore.resources`: an Encore resource gen writes for the
 *          service, its kind, its subject (what it is the resource of) and its locked Encore name.
 * Boundary: a type only. `kind` is `service`, `database`, `topic`, `subscription`, `cron`, `cluster`, `keyspace`,
 *           `bucket` or `secret`;
 *           `adopted` marks a name written in `defineService({ encore })` rather than derived; a `cluster` row also locks
 *           its `evictionPolicy`, or records that the app declares it elsewhere (`declared`).
 * Runtime: isomorphic
 * Governing contract: ADR 0294 (decisions 20 and 22); STA-2933; STA-2935.
 */

/** One locked Encore resource of a service. */
export type EncoreResource = {
  /**
   * The resource kind: `service`, `database`, `topic`, `subscription`, `cron`, `cluster`, `keyspace`, `bucket` or
   * `secret`.
   */
  readonly kind: string;
  /** What it is the resource of: `service`, `database`, a wire name, `relay <wire>`, `queue.<name>`, a key. */
  readonly subject: string;
  /** The Encore name, locked: a change fails `stackra gen --check` unless the class carries `@Renamed(<old name>)`. */
  readonly name: string;
  /** The declaring class, when there is one: what `@Renamed` is read from. */
  readonly class?: string;
  /** True when the name was adopted from `defineService({ encore })`. */
  readonly adopted?: true;
  /**
   * A `cluster` row's eviction policy, locked like its name: a change fails `stackra gen --check`, because Encore would
   * reconfigure the existing cluster. Absent on a cluster declared elsewhere.
   */
  readonly evictionPolicy?: string;
  /** A `cluster` row the app declares elsewhere: the service references it (`CacheCluster.named`), never declares it. */
  readonly declared?: "elsewhere";
};

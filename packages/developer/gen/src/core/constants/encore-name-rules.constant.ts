/**
 * Stackra file contract:
 * Purpose: `ENCORE_NAME_RULES`, the name each Encore resource kind takes (what Encore itself accepts): a service or a
 *          database in lowercase words joined by `-` or `_`, a topic, subscription, CronJob or bucket in kebab-case, a
 *          cache keyspace as a key pattern of `/`-joined segments (`:param` or a literal).
 * Boundary: a constant only; read by `encoreResourcesOf`, which refuses a name that breaks its rule
 *           (`encore_name_invalid`) before Encore would at build.
 * Runtime: isomorphic
 * Governing contract: ADR 0091 (the generated Encore app); STA-2933.
 */

/** The name rule of each Encore resource kind gen writes. */
export const ENCORE_NAME_RULES: Readonly<Record<string, RegExp>> = {
  service: /^[a-z][a-z0-9]*(?:[-_][a-z0-9]+)*$/,
  database: /^[a-z][a-z0-9]*(?:[-_][a-z0-9]+)*$/,
  topic: /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/,
  subscription: /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/,
  cron: /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/,
  bucket: /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/,
  cluster: /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/,
  // A string-keyed keyspace: static segments and exactly one `:key` (Encore's rule for a basic key type).
  keyspace: /^(?=[^:]*:key(?:\/|$)[^:]*$)[a-z][a-z0-9_-]*(?:\/(?::key|[a-z0-9][a-z0-9_-]*))+$/,
  // An Encore secret is an identifier: `STRIPE_SECRET_KEY`, or an existing app's `StripeSecretKey`.
  secret: /^[A-Za-z][A-Za-z0-9_]*$/,
};

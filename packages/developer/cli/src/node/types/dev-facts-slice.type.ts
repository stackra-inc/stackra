/**
 * Stackra file contract:
 * Purpose: `DevFactsSlice`, the part of `.stackra/dev/ports.json` the CLI's readers use: the `infra` addresses (the
 *          gateway's port, a dev Postgres's url), each field unknown until its reader checks it.
 * Boundary: a type only; `devFactsOf` returns it, and `@stackra/runway`'s `RUNWAY_FACTS_SCHEMA` is the full shape.
 * Runtime: node
 * Governing contract: ADR 0305 (rules 10 and 12: one declaration per file); ADR 0296 (decision 1); STA-3299.
 */

/** The dev facts' infra addresses, unchecked. */
export type DevFactsSlice = {
  /** Each dev infra entry by its runway block name (`gateway`, `postgres`, …): its port and url. */
  readonly infra?: Readonly<
    Record<string, { readonly port?: unknown; readonly url?: unknown } | undefined>
  >;
};

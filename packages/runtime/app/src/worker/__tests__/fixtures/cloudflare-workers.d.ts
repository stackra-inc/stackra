/**
 * Stackra file contract:
 * Purpose: the type of the Workers runtime module `cloudflare:workers` for this member's typecheck: `env`, the Worker's
 *          bindings, as the `./worker` drivers of @stackra/database, @stackra/filesystem, @stackra/cache,
 *          @stackra/locking and @stackra/queue read it. The end-to-end fixture (`e2e-worker.fixture.ts`) imports those
 *          entries, so tsc reads their source (the `@stackra/source` condition), but not the ambient declaration each
 *          of those packages keeps for its own typecheck; a consumer of a `./worker` entry declares the module itself,
 *          as a Worker member's `wrangler types` file does.
 * Boundary: an ambient declaration for typecheck only, never built or published (`src/**\/__tests__` is outside every
 *           entry). The same shape as the packages' own declarations: `env` as an object read by name.
 * Runtime: worker
 * Governing contract: ADR 0284 (Workers members); ADR 0127 2026-10-24 note (`./worker` entry); ADR 0542 (decision 11).
 */
declare module "cloudflare:workers" {
  /** The Worker's bindings by name. */
  export const env: object;
}

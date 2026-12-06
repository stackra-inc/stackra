/**
 * Stackra file contract:
 * Purpose: `workerBinding`, the Worker binding of a name: what a `./worker` driver of @stackra/filesystem reads its Workers
 *          resource from, by the name its configuration gives.
 * Boundary: reads `env` from the runtime module `cloudflare:workers`, so it runs in a Worker only; tests mock this
 *           file. Answers by name and lists nothing. A binding is never named by a literal in a driver: the name comes
 *           from config (ADR 0542: configuration, not code).
 * Runtime: worker
 * Governing contract: ADR 0284 (Workers members); ADR 0297 (decision 3); ADR 0542.
 */
import { env } from "cloudflare:workers";

/**
 * The binding named `name`, or `undefined` when the Worker has none.
 *
 * @example
 * const bound = workerBinding(config.binding);
 */
export function workerBinding(name: string): unknown {
  return Reflect.get(env, name);
}

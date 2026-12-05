/**
 * Stackra file contract:
 * Purpose: `termsKeysOf(driverProvider, model)`, the keys a member's terms are looked up by, most specific first: the
 *          full upstream model id (`openai/gpt-4o-mini`), then its upstream provider (`openai`, `workers-ai`), and
 *          only for a model with no upstream prefix the driver's own key (`remote_step`), since a gateway such as
 *          Cloudflare fronts many upstreams with different terms.
 * Boundary: pure.
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decision 29).
 */

/**
 * The lookup keys of a member.
 *
 * @example
 * termsKeysOf("cloudflare", "openai/gpt-4o-mini"); // ["openai/gpt-4o-mini", "openai"]
 */
export function termsKeysOf(driverProvider: string, model: string): string[] {
  const slash = model.indexOf("/");
  return slash > 0 ? [model, model.slice(0, slash)] : [model, driverProvider];
}

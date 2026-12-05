/**
 * Stackra file contract:
 * Purpose: `composeMembersOf(facts)`, the service members of a build, each member key beside its engine service name
 *          (R4-H1, STA-3273). The member key names everything Runway sets per member (the Compose service
 *          `app-<member>`, `STACKRA_HOSTED_SERVICES`, `STACKRA_QUEUE_NAMESPACE`, the image map); the engine name is
 *          only what the engine's build selects (`--services`) and what service discovery is keyed by. They differ
 *          when a member adopts an engine name (`shop` → `orders`).
 * Boundary: pure. Facts written before gen recorded the members name each service by one name, used for both.
 * Runtime: isomorphic
 * Governing contract: the 2026-12-04 loop 1 plan, step 10; STA-3273.
 */
import type { ComposeBuildFacts } from "#core/types/compose-build-facts.type";
import type { ComposeMember } from "#core/types/compose-member.type";

/**
 * The members of `facts`, by member key.
 *
 * @example
 * composeMembersOf(facts); // [{ member: "shop", service: "orders" }]
 */
export function composeMembersOf(facts: ComposeBuildFacts): readonly ComposeMember[] {
  return facts.members ?? facts.services.map((service) => ({ member: service, service }));
}

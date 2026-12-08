/**
 * Stackra file contract:
 * Purpose: `gatewayBindingOf(member)`, the name of the service binding the product's API gateway calls member
 *          `member` through (STA-3827): `SVC_` and the key in SCREAMING_SNAKE (`billing-events` is
 *          `SVC_BILLING_EVENTS`). The deploy config binds it to the member's Worker of the environment; the gateway
 *          module reads it from its route table.
 * Boundary: pure.
 * Runtime: isomorphic
 * Governing contract: ADR 0542 (amendment of 2026-12-09); STA-3827.
 */
import { WORKER_GATEWAY } from "#core/constants/worker-gateway.constant";

/**
 * The binding name of `member`.
 *
 * @example
 * gatewayBindingOf("billing-events"); // "SVC_BILLING_EVENTS"
 */
export function gatewayBindingOf(member: string): string {
  return `${WORKER_GATEWAY.bindingPrefix}${member.toUpperCase().replaceAll("-", "_")}`;
}

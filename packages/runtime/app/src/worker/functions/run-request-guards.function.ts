/**
 * Stackra file contract:
 * Purpose: `runRequestGuards`, the request guards of a Workers invocation: every `RequestGuard` its request container
 *          resolves, lowest `order` first (wiring order for equal orders), each `check`ed on `request`; once all pass,
 *          the invocation's trace carrier (`WORKER_TRACE_CARRIERS`) takes the request's `traceparent` and the edge's
 *          request id. The same steps as the engine target's `handlers.guard`.
 * Boundary: a guard's refusal propagates unchanged, for `serveGuardedCall` (a routed call: one generic 401/403, or 429
 *           for a rate limit) or the upgrade path to answer. It runs at most once per request container
 *           (`WORKER_GUARDED_REQUESTS`): inside `serveGuardedCall` over the exact body bytes for a routed call, or before
 *           the upgrade hook for a WebSocket upgrade; a routed call after an upgrade hook that did not take the request
 *           skips them, so a one-time check (the edge nonce) never sees the same request twice. A refused request is
 *           not marked.
 * Runtime: worker
 * Governing contract: ADR 0457 (request guards); ADR 0437 (server-check order); ADR 0184 (decision 1); ADR 0542
 *                     (decision 1).
 */
import type { Container } from "@stackra/container";

import { checkRequestGuards } from "#server/functions/check-request-guards.function";
import { WORKER_GUARDED_REQUESTS } from "#worker/constants/worker-guarded-requests.constant";
import { WORKER_TRACE_CARRIERS } from "#worker/constants/worker-trace-carriers.constant";

/**
 * Runs every request guard of `container` on `request`.
 *
 * @throws Refusal from the first guard that refuses `request`.
 * @example
 * await runRequestGuards(request, container); // throws EdgeSignatureInvalidError for a forged edge signature
 */
export async function runRequestGuards(
  request: Request,
  container: Pick<Container, "getAll">,
): Promise<void> {
  if (WORKER_GUARDED_REQUESTS.has(container)) return;
  // the engine target's guard step (`handlers.guard`), so the order and the carrier fill are the same
  await checkRequestGuards(request, container, WORKER_TRACE_CARRIERS.get(container));
  WORKER_GUARDED_REQUESTS.add(container);
}

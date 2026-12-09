/**
 * Stackra file contract:
 * Purpose: `checkRequestGuards(request, container, carrier)`, the guard step both targets run on an inbound request:
 *          every `RequestGuard` the request container resolves, lowest `order` first (wiring order for equal orders),
 *          each `check`ed on `request`; once all pass, the call's trace carrier takes the request's `traceparent` and
 *          its request id (`requestIdOf`: `x-request-id`, else the legacy edge name until 0.38.0). The engine target's `handlers.guard` and the Workers target's `runRequestGuards`
 *          both call it, so the order and the carrier fill can never drift apart.
 * Boundary: a guard's refusal propagates unchanged and the later guards do not run; the carrier is filled only after
 *           every guard passed, and only when the call has one (a `Tracer` is bound). Marks nothing: each caller keeps
 *           its own once-per-request rule.
 * Runtime: node
 * Governing contract: ADR 0457 (request guards); ADR 0437 (server-check order); ADR 0184 (decision 1); ADR 0542
 *                     (decision 1).
 */
import type { Container } from "@stackra/container";
import { requestIdOf } from "@stackra/contracts";
import type { TraceCarrier } from "@stackra/contracts";

import { RequestGuard } from "#server/bases/request-guard.base";

/**
 * Runs every request guard of `container` on `request`, then fills `carrier` from its headers.
 *
 * @throws Refusal from the first guard that refuses `request`.
 * @example
 * await checkRequestGuards(request, scoped, carriers.get(scoped));
 */
export async function checkRequestGuards(
  request: Request,
  container: Pick<Container, "getAll">,
  carrier: TraceCarrier | undefined,
): Promise<void> {
  // Array#sort is stable, so guards of equal order keep wiring order.
  // oxlint-disable-next-line unicorn/no-array-sort -- sorts an array built here, which nothing else holds; toSorted is ES2023 and the base lib is ES2022
  const guards = container.getAll(RequestGuard).sort((a, b) => a.order - b.order);
  for (const guard of guards) await guard.check(request);
  if (carrier === undefined) return;
  const traceparent = request.headers.get("traceparent");
  const tracestate = request.headers.get("tracestate");
  const requestId = requestIdOf(request.headers);
  if (traceparent !== null) carrier.traceparent = traceparent;
  if (traceparent !== null && tracestate !== null) carrier.tracestate = tracestate;
  if (requestId !== undefined) carrier.requestId = requestId;
}

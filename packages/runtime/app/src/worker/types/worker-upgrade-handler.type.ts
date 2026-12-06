/**
 * Stackra file contract:
 * Purpose: `WorkerUpgradeHandler`, the hook the Workers service runtime asks first for a WebSocket upgrade request:
 *          the realtime package's Durable Object router (@stackra/realtime/worker `routeRealtimeUpgrade`) answers
 *          it, or returns `undefined` to let the route table serve the request.
 * Boundary: a type only. It runs after the request guards and before the route table.
 * Runtime: worker
 * Governing contract: ADR 0542 (decision 4: realtime on Durable Objects).
 */
import type { Container } from "@stackra/container";

import type { WorkerInvocation } from "#worker/types/worker-invocation.type";

/** Answers an upgrade request, or `undefined` when it is not one this hook serves. */
export type WorkerUpgradeHandler = (
  request: Request,
  container: Container,
  invocation: WorkerInvocation,
) => Promise<Response | undefined>;

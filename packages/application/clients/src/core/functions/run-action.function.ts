/**
 * Stackra file contract:
 * Purpose: `runAction`, one run of an action from a client: sends it, then invalidates the queries it changes (the
 *          declared ones plus those its answer names); when the network is down and the offline map lets the queue
 *          hold the action, queues it instead.
 * Boundary: internal to `useAction`; not exported from an entry. A call is queued only after a network failure, never
 *           after a refusal; the queued call keeps the wire input and is ordered behind the earlier calls on the record
 *           its route names (the first `:param`). An online-only action rethrows the network error; a capped action
 *           past its offline cap rejects with the queue's `offline_cap_reached`. An invalid input is refused before
 *           anything is sent. With `refreshOn: settled` a sent call that failed still refreshes its declared queries
 *           (not `refreshFrom`, which needs an answer) before the failure is rethrown; a queued call refreshes nothing.
 *           The transport mints each write's Idempotency-Key, as before.
 * Runtime: isomorphic
 * Governing contract: ADR 0059 (offline queue); ADR 0227 (no sync engine); ADR 0260 (decision 4); ADR 0079.
 */
import { isRefusal } from "@stackra/errors";
import { OfflineError } from "@stackra/query";
import type { MutationQueue } from "@stackra/query";
import type { QueryClient } from "@tanstack/query-core";

import { RefreshMoment } from "#contracts/enums/refresh-moment.enum";
import { TransportFailure } from "#contracts/enums/transport-failure.enum";
import type { ClientTransport } from "#contracts/ports/client-transport.port";
import type { ClientRequest } from "#contracts/types/client-request.type";
import { TransportError } from "#core/errors/transport.error";
import { clientRequest } from "#core/functions/client-request.function";
import { refreshQueries } from "#core/functions/refresh-queries.function";
import type { ActionRef } from "#core/types/action-ref.type";
import type { ActionResult } from "#core/types/action-result.type";
import type { QueryTarget } from "#core/types/query-target.type";
import type { RefInput } from "#core/types/ref-input.type";
import type { RefOutput } from "#core/types/ref-output.type";

/** What a run uses. */
interface ActionRuntime<A extends ActionRef = ActionRef> {
  /** Sends the call. */
  readonly transport: ClientTransport;

  /** Holds the call while offline; absent when the host binds no queue. */
  readonly queue?: MutationQueue;

  /** The query cache whose results the call makes stale. */
  readonly client?: QueryClient;

  /** The queries whose cached results are stale after a sent call. */
  readonly invalidates?: readonly QueryTarget[];

  /** The queries the answer makes stale, read from the answer and the input after a call that answered. */
  readonly refreshFrom?: (data: RefOutput<A>, input: RefInput<A>) => readonly QueryTarget[];

  /** When the declared invalidations run; `success` when unset. */
  readonly refreshOn?: RefreshMoment;

  /** Shares one refresh with the other batched writes of this turn. */
  readonly batchRefresh?: boolean;
}

/** The record the call changes: the value of the route's first `:param`, when it has one. */
function aggregateOf(request: ClientRequest): string | undefined {
  const name = /:([A-Za-z][A-Za-z0-9]*)/.exec(request.endpoint?.path ?? "")?.[1];
  const input = request.input;
  if (name === undefined || typeof input !== "object" || input === null || Array.isArray(input))
    return undefined;
  const value = input[name];
  return typeof value === "string" ? value : undefined;
}

/** Refreshes `targets` in the runtime's cache, when it has one. */
function refresh<A extends ActionRef>(
  runtime: ActionRuntime<A>,
  targets: readonly QueryTarget[],
): Promise<void> {
  const client = runtime.client;
  if (client === undefined) return Promise.resolve();
  return refreshQueries(client, targets, { batch: runtime.batchRefresh === true });
}

/**
 * Sends `action` with `input`, or queues it while offline when it may be queued.
 *
 * @throws ClientError the producer's refusal, an invalid input, or the network error of an online-only action.
 * @example
 * await runAction({ transport, client, invalidates: [ListOrdersQuery] }, CancelOrderAction, { orderId });
 */
export async function runAction<A extends ActionRef>(
  runtime: ActionRuntime<A>,
  action: A,
  input: RefInput<A>,
): Promise<ActionResult<RefOutput<A>>> {
  const request = clientRequest(action, input);
  let data: unknown;
  try {
    data = await runtime.transport.send(request);
  } catch (error) {
    const isOffline = isRefusal(error, TransportError) && error.reason === TransportFailure.Network;
    if (isOffline && runtime.queue !== undefined) {
      try {
        await runtime.queue.enqueue(action, request.input, aggregateOf(request));
        return { queued: true };
      } catch (refusedError) {
        if (!isRefusal(refusedError, OfflineError)) throw refusedError;
      }
    }
    if (runtime.refreshOn === RefreshMoment.Settled)
      await refresh(runtime, runtime.invalidates ?? []);
    throw error;
  }
  // The transport decoded the answer with the action's output schema.
  const answer = data as RefOutput<A>;
  await refresh(runtime, [
    ...(runtime.invalidates ?? []),
    ...(runtime.refreshFrom?.(answer, input) ?? []),
  ]);
  return { queued: false, data: answer };
}

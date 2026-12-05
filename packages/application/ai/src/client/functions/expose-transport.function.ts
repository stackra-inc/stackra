/**
 * Stackra file contract:
 * Purpose: `exposeTransport(core, carrier)`, the `AssistantTransport` every carrier shares: status, last `seq` and
 *          refusal read from the core; `connect` stores the hello (starting the gate over when the thread changes),
 *          moves to connecting (or reconnecting after a `seq`) and opens; `send` checks the message and writes only while open; `close` shuts the carrier and
 *          forgets every listener.
 * Boundary: no I/O of its own: the socket, SSE and mock carriers do that. One place for the rule that a write is
 *           refused, never queued, unless the connection is open (ADR 0538 Enforcement of 1.7).
 * Runtime: isomorphic
 * Governing contract: ADR 0538 (decisions 12 and 13).
 */
import { TransportStatus } from "#client/enums/transport-status.enum";
import type { AssistantTransport } from "#client/types/assistant-transport.type";
import type { TransportCarrier } from "#client/types/transport-carrier.type";
import type { TransportCore } from "#client/types/transport-core.type";

/**
 * The transport over `core`, carried by `carrier`.
 *
 * @example
 * return exposeTransport(core, { isClosed: () => isClosed, open, write, shut });
 */
export function exposeTransport(
  core: TransportCore,
  carrier: TransportCarrier,
): AssistantTransport {
  return {
    get status() {
      return core.status;
    },
    get lastSeq() {
      return core.lastSeq;
    },
    get refusal() {
      return core.refusal;
    },
    connect(hello) {
      if (carrier.isClosed()) return;
      const previous = core.hello.threadId;
      if (previous !== null && previous !== hello.threadId) core.reset();
      core.hello = hello;
      core.setStatus(core.lastSeq > 0 ? TransportStatus.Reconnecting : TransportStatus.Connecting);
      carrier.open(hello);
    },
    setPageContext: core.setPageContext,
    send(message) {
      const frame = core.frame(message);
      return core.status === TransportStatus.Open && carrier.write(frame, message);
    },
    subscribe: core.subscribe,
    onStatus: core.onStatus,
    onNotice: core.onNotice,
    close() {
      if (carrier.isClosed()) return;
      carrier.shut();
      core.setStatus(TransportStatus.Closed);
      core.clear();
    },
  };
}

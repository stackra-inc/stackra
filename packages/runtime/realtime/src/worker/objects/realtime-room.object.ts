/**
 * Stackra file contract:
 * Purpose: `RealtimeRoomObject`, the Durable Object class of one realtime channel or collaboration room on Workers:
 *          accepts WebSockets with the hibernation API (`state.acceptWebSocket`, a tag per member), answers
 *          `webSocketMessage` and `webSocketClose`, keeps presence in socket attachments so it survives hibernation,
 *          and fans a broadcast posted to `fetch` out to every socket.
 * Boundary: the generated Workers entry re-exports it and Runway binds it when config selects the `durable_object`
 *           realtime driver (gen's `WORKER_DURABLE_OBJECT_CLASSES`). It verifies the subscribe token the router passes
 *           and enforces `realtime.rooms` caps with the engine target's error codes. Hibernation means no timer keeps it
 *           awake: idle close uses an alarm.
 * Runtime: worker
 * Governing contract: ADR 0542 (decisions 4 and 5); ADR 0346.
 */

/**
 * One realtime room.
 *
 * @example
 * // .stackra/entry/worker.ts
 * export { RealtimeRoomObject } from "@stackra/realtime/worker";
 */
export class RealtimeRoomObject {
  /** The runtime's object state (sockets, storage and alarms). */
  protected readonly state: unknown;

  /**
   * @param state - the runtime's object state.
   * @param _env - the Worker's bindings (unused).
   */
  constructor(state: unknown, _env: unknown) {
    this.state = state;
  }

  /**
   * Accepts a WebSocket upgrade, or fans out a posted broadcast.
   *
   * @throws Error always, until lane `realtime` (STA-3397) fills it.
   */
  fetch(_request: Request): Promise<Response> {
    throw new Error(
      "not implemented in contract: RealtimeRoomObject.fetch (STA-3397, lane realtime)",
    );
  }

  /**
   * Handles one message from a hibernated socket.
   *
   * @throws Error always, until lane `realtime` (STA-3397) fills it.
   */
  webSocketMessage(_socket: unknown, _message: string | ArrayBuffer): Promise<void> {
    throw new Error(
      "not implemented in contract: RealtimeRoomObject.webSocketMessage (STA-3397, lane realtime)",
    );
  }

  /**
   * Forgets a closed socket and tells the room.
   *
   * @throws Error always, until lane `realtime` (STA-3397) fills it.
   */
  webSocketClose(_socket: unknown, _code: number, _reason: string, _clean: boolean): Promise<void> {
    throw new Error(
      "not implemented in contract: RealtimeRoomObject.webSocketClose (STA-3397, lane realtime)",
    );
  }
}

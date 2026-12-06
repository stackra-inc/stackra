/**
 * Stackra file contract:
 * Purpose: the Durable Object driver of the `RealtimeDriver` port (`realtime.driver: "durable_object"`), for a Workers
 *          service: a broadcast goes to the `RealtimeRoomObject` of its channel (named by the channel, in the namespace
 *          bound as `realtime.durableObject.binding`), which holds that channel's WebSockets with the hibernation API
 *          and answers how many it reached, so every isolate publishes to the same sockets.
 * Boundary: a Worker isolate holds no socket: the room objects do, so the in-process maps of `RealtimeHub` and
 *           `RealtimeRooms` are not used on this target. Subscribe tokens, room caps (`realtime.rooms`), message size
 *           and rate limits are enforced in the object with the same rules and error codes as the engine target. A
 *           missing binding fails the boot with a `TypeError` naming it. The engine target keeps `sse`, `websocket` and
 *           the Valkey fan-out.
 * Runtime: worker
 * Governing contract: ADR 0542 (decisions 4 and 5); ADR 0346 (collaboration rooms).
 */
import { Driver } from "@stackra/container";

import type { RealtimeConfig } from "#config/realtime.config";
import { RealtimeDriver } from "#contracts/ports/realtime-driver.port";
import type { RealtimeBroadcast } from "#contracts/types/realtime-broadcast.type";

/**
 * Broadcasts through Durable Object rooms.
 *
 * @example
 * // runway.yaml, a Workers environment
 * config: { realtime: { driver: durable_object } }
 */
export class DurableObjectRealtimeDriver extends Driver(RealtimeDriver) {
  /** The binding name (`realtime.durableObject`) and the room caps. */
  protected readonly config: RealtimeConfig;

  /**
   * @param config - `realtime.durableObject` names the binding; `realtime.rooms` holds the caps.
   */
  constructor(config: RealtimeConfig) {
    super();
    this.config = config;
  }

  /**
   * Sends `broadcast` to its channel's room and answers how many sockets it reached.
   *
   * @throws Error always, until lane `realtime` (STA-3397) fills it.
   */
  publish(_broadcast: RealtimeBroadcast): Promise<number> {
    throw new Error(
      "not implemented in contract: DurableObjectRealtimeDriver.publish (STA-3397, lane realtime)",
    );
  }
}

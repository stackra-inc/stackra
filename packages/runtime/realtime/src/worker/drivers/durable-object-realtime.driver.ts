/**
 * Stackra file contract:
 * Purpose: the Durable Object driver of the `RealtimeDriver` port (`realtime.driver: "durable_object"`), for a Workers
 *          service: a broadcast goes to the `RealtimeRoomObject` of its channel's audience (`tenant.<id>` or
 *          `principal.<id>`, the channel without its module), in the namespace bound as
 *          `realtime.durableObject.binding`, which holds that audience's WebSockets with the hibernation API, delivers
 *          to the sessions that may receive it and answers how many it reached, so every isolate publishes to the same
 *          sockets. A principal's channel also reaches that principal's subscribers in their tenant objects: the
 *          principal object lists the tenant objects `routeRealtimeUpgrade` registered, the driver posts to each, and
 *          forgets one that no longer holds the principal.
 * Boundary: a Worker isolate holds no socket: the room objects do, so the in-process maps of `RealtimeHub` and
 *           `RealtimeRooms` are not used on this target. The permission, channel and realm rule (`mayReceive`, with
 *           `realtime.channelRealms`) is applied in the object, as the hub applies it. A missing binding fails the boot
 *           with a `TypeError` naming it, and so does `realtime.tokenSeal` other than `hmac`: the room objects redeem
 *           only sealed tokens, so with the `process` seal every connect would be refused with 4401. A channel that is
 *           not `<tenant|principal>.<id>.<module>` reaches no one (0), as the hub would. A failed post to the audience
 *           object rejects `publish`; a failed post to one of a principal's tenant objects is logged and skipped, so
 *           the others still deliver. Pub/sub stays at most once, as on the engine. Logs carry the channel's audience
 *           object and counts, never a session or a token. The engine target keeps `sse`, `websocket` and the Valkey
 *           fan-out.
 * Runtime: worker
 * Governing contract: ADR 0542 (decisions 4 and 5); ADR 0225 (decision 1); ADR 0346 (collaboration rooms).
 */
import { Driver } from "@stackra/container";
import type { Logger } from "@stackra/contracts";

import type { RealtimeConfig } from "#config/realtime.config";
import { RealtimeDriver } from "#contracts/ports/realtime-driver.port";
import type { RealtimeBroadcast } from "#contracts/types/realtime-broadcast.type";
import { ROOM_OBJECT_PROTOCOL as P } from "#worker/constants/room-object-protocol.constant";
import { roomNamespace } from "#worker/functions/room-namespace.function";
import { channelRoomOf } from "#worker/functions/channel-room-of.function";
import { roomPost } from "#worker/functions/room-post.function";
import type { DurableObjectNamespaceLike } from "#worker/types/durable-object-namespace-like.type";
import type { DurableObjectStubLike } from "#worker/types/durable-object-stub-like.type";
import type { RoomBroadcastAnswer } from "#worker/types/room-broadcast-answer.type";

/**
 * Broadcasts through Durable Object rooms.
 *
 * @example
 * // runway.yaml, a Workers environment
 * config: { realtime: { driver: durable_object, tokenSeal: hmac } }
 */
export class DurableObjectRealtimeDriver extends Driver(RealtimeDriver) {
  /** The binding name (`realtime.durableObject`) and the realms allowed on tenant channels. */
  protected readonly config: RealtimeConfig;

  /** Where a skipped tenant object is reported. */
  protected readonly logger: Logger;

  /** The room objects. */
  private readonly rooms: DurableObjectNamespaceLike;

  /**
   * @param config - `realtime.durableObject` names the binding; `realtime.channelRealms` gates tenant channels.
   * @param logger - reports a principal's tenant object that could not be reached.
   * @throws TypeError when `realtime.tokenSeal` is not `hmac`, or the binding is missing.
   */
  constructor(config: RealtimeConfig, logger: Logger) {
    super();
    if (config.tokenSeal !== "hmac")
      throw new TypeError(
        `realtime.driver is "durable_object" but realtime.tokenSeal is "${config.tokenSeal}": the room objects redeem only sealed tokens, so set realtime.tokenSeal to "hmac" (with the REALTIME_TOKEN_KEY secret)`,
      );
    this.config = config;
    this.logger = logger;
    this.rooms = roomNamespace(config.durableObject.binding);
  }

  /**
   * Sends `broadcast` to its channel's audience object (and, for a principal's channel, to the tenant objects where
   * that principal subscribed) and answers how many sockets it reached.
   *
   * @throws Error when the audience object answers with an error.
   */
  async publish(broadcast: RealtimeBroadcast): Promise<number> {
    const target = channelRoomOf(broadcast.message.channel);
    if (target === undefined) return 0;
    const principalId = target.audience === "principal" ? target.id : undefined;
    const first = await this.post(target.room, broadcast, principalId);
    if (principalId === undefined || first.rooms.length === 0) return first.reached;
    const answers = await Promise.allSettled(
      first.rooms.map((room) => this.post(room, broadcast, principalId)),
    );
    let reached = first.reached;
    const gone: string[] = [];
    answers.forEach((answer, index) => {
      const room = first.rooms[index] as string;
      if (answer.status === "rejected") {
        this.logger.warn("realtime.durable_object.room_unreachable", {
          room,
          cause: answer.reason,
        });
        return;
      }
      reached += answer.value.reached;
      if (!answer.value.present) gone.push(room);
    });
    if (gone.length > 0)
      await this.stub(target.room)
        .fetch(roomPost(P.unregister, { rooms: gone, generation: first.generation }))
        .catch((error: unknown) =>
          this.logger.warn("realtime.durable_object.unregister_failed", {
            room: target.room,
            cause: error,
          }),
        );
    return reached;
  }

  /** Posts `broadcast` to the object named `room` and reads its answer. */
  private async post(
    room: string,
    broadcast: RealtimeBroadcast,
    principalId: string | undefined,
  ): Promise<RoomBroadcastAnswer> {
    const response = await this.stub(room).fetch(
      roomPost(P.broadcast, {
        broadcast,
        realms: this.config.channelRealms,
        ...(principalId === undefined ? {} : { principalId }),
      }),
    );
    if (!response.ok)
      throw new Error(`realtime room object ${room} answered ${response.status} to a broadcast`);
    return (await response.json()) as RoomBroadcastAnswer;
  }

  /** The stub of the object named `room`. */
  private stub(room: string): DurableObjectStubLike {
    return this.rooms.get(this.rooms.idFromName(room));
  }
}

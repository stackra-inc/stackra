/**
 * Stackra file contract:
 * Purpose: `channelRoomOf(channel)`, the Durable Object a broadcast on `channel` goes to: its audience object,
 *          `tenant.<id>` or `principal.<id>` (the channel without its module).
 * Boundary: pure. One object per audience lets one socket hear every module's channel of its tenant; a channel that is
 *           not `<tenant|principal>.<id>.<module>` has no object, so it reaches no one, as `mayReceive` refuses it.
 * Runtime: worker
 * Governing contract: ADR 0542 (decision 4); ADR 0225 (decision 1).
 */
import type { ChannelRoom } from "#worker/types/channel-room.type";

/**
 * The audience object of `channel`, or `undefined` when the channel is not `<tenant|principal>.<id>.<module>`.
 *
 * @example
 * channelRoomOf("tenant.ten_1.orders"); // { audience: "tenant", id: "ten_1", room: "tenant.ten_1" }
 */
export function channelRoomOf(channel: string): ChannelRoom | undefined {
  const [audience, id, module, ...rest] = channel.split(".");
  if (id === undefined || id === "" || module === undefined || module === "" || rest.length > 0)
    return undefined;
  if (audience !== "tenant" && audience !== "principal") return undefined;
  return { audience, id, room: `${audience}.${id}` };
}

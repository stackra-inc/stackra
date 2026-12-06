/**
 * Stackra file contract:
 * Purpose: `ChannelRoom`, a broadcast channel's audience object: whether it is a tenant's or a principal's, that id,
 *          and the object's name (`<audience>.<id>`).
 * Boundary: a type only; `channelRoomOf` builds it from a channel.
 * Runtime: worker
 * Governing contract: ADR 0542 (decision 4); ADR 0225 (decision 1).
 */

/** A broadcast channel's audience object. */
export interface ChannelRoom {
  /** `tenant` or `principal`. */
  readonly audience: "tenant" | "principal";

  /** The tenant's or principal's public id. */
  readonly id: string;

  /** The object's name, `<audience>.<id>`. */
  readonly room: string;
}

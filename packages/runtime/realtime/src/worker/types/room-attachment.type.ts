/**
 * Stackra file contract:
 * Purpose: `RoomAttachment`, either attachment `RealtimeRoomObject` keeps with a socket: a channel subscriber's or a
 *          room member's, told apart by `kind`.
 * Boundary: a type only.
 * Runtime: worker
 * Governing contract: ADR 0542 (decision 4).
 */
import type { ChannelAttachment } from "#worker/types/channel-attachment.type";
import type { MemberAttachment } from "#worker/types/member-attachment.type";

/** The attachment a socket of the room object carries: a channel subscriber's or a room member's. */
export type RoomAttachment = ChannelAttachment | MemberAttachment;

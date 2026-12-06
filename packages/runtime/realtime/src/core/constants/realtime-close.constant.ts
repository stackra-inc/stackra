/**
 * Stackra file contract:
 * Purpose: `REALTIME_CLOSE`, the WebSocket close codes and reasons a realtime server sends, by cause: a subscribe or
 *          room token that is unknown, used or expired (4401 `unauthorised`), a token whose lifetime ended (4001
 *          `token_expired`), a room member silent for the idle time (4408 `idle`) and a room cap reached (4429
 *          `room_limit_reached`).
 * Boundary: data only. The engine drivers (`websocket`, `RealtimeRooms`) and the Workers room object
 *           (`RealtimeRoomObject`) close with these same pairs, so a client handles one set of codes on both targets.
 *           Codes are in the application range 4000 to 4999.
 * Runtime: isomorphic
 * Governing contract: ADR 0225 (decision 1); ADR 0346 (decision 6); ADR 0542 (decision 4).
 */

/** One close code and its reason. */
interface RealtimeClose {
  /** The application close code (4000 to 4999). */
  readonly code: number;

  /** The reason text sent with it. */
  readonly reason: string;
}

/** The close of each cause. */
export const REALTIME_CLOSE = {
  /** The token was unknown, already used, tampered with or expired at connect. */
  unauthorised: { code: 4401, reason: "unauthorised" },
  /** The token's lifetime ended while connected; reconnect with a new one. */
  tokenExpired: { code: 4001, reason: "token_expired" },
  /** The room member sent nothing for `realtime.rooms.idleCloseSeconds`. */
  idle: { code: 4408, reason: "idle" },
  /** A room cap (members, message bytes, messages per second) was reached. */
  limit: { code: 4429, reason: "room_limit_reached" },
} as const satisfies Readonly<Record<string, RealtimeClose>>;

/**
 * Stackra file contract:
 * Purpose: `postgresReachable(host, port, timeoutMs?)`, whether a TCP connection to the dev Postgres opens: the row the
 *          quick doctor shows instead of "Docker engine running" when `stackra dev --postgres` hands the engine that
 *          server (STA-3294, question 10). The engine's daemon logs in and creates the databases and roles itself; a
 *          refused login or a missing extension shows in its own output at the first run.
 * Boundary: opens one TCP connection and closes it at once, sending nothing, so no login is tried and no password
 *           travels; starts and stops nothing.
 * Runtime: node
 * Governing contract: STA-3294 (question 10, item 3 of the spike's plan).
 */
import { createConnection } from "node:net";

/**
 * Whether the server accepts a TCP connection.
 *
 * @param host - the server's host (an IPv6 address may keep its URL brackets).
 * @param port - its port.
 * @param timeoutMs - how long to wait (2 s by default).
 * @returns true when the connection opens in time.
 * @example
 * await postgresReachable("127.0.0.1", 5432); // true while Postgres listens there
 */
export function postgresReachable(host: string, port: number, timeoutMs = 2000): Promise<boolean> {
  return new Promise((resolve) => {
    const socket = createConnection({ host: host.replace(/^\[(.*)\]$/, "$1"), port });
    const done = (reached: boolean): void => {
      socket.destroy();
      resolve(reached);
    };
    socket.setTimeout(timeoutMs, () => done(false));
    socket.once("connect", () => done(true));
    socket.once("error", () => done(false));
  });
}

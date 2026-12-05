/**
 * Stackra file contract:
 * Purpose: `socketAnswers(path, timeoutMs?)`, whether a process accepts connections on the unix socket at `path`:
 *          `yes` when a connection opens, `no` when the socket file is missing or refuses (`ENOENT`, `ECONNREFUSED`: a
 *          daemon that died leaves its file behind), and `unknown` for any other error or no answer in time. A
 *          `--postgres` dev run asks this of the engine daemon's socket before it starts anything (STA-3294, risk R2).
 * Boundary: opens one connection and closes it at once, writing nothing on it, so the daemon sees a client that came
 *           and went; starts and stops nothing.
 * Runtime: node
 * Governing contract: STA-3294 (question 10, risk R2: detect a running daemon, never restart it).
 */
import { createConnection } from "node:net";

import type { SocketAnswer } from "#node/engine/types/socket-answer.type";

/** The errors that mean nothing listens: no socket file, or a file no process holds any more. */
const NOTHING_LISTENS = new Set(["ENOENT", "ECONNREFUSED"]);

/**
 * Whether something listens on the unix socket at `path`.
 *
 * @param path - the socket file.
 * @param timeoutMs - how long to wait for the connection (1 s by default).
 * @returns `yes`, `no` or `unknown`.
 * @example
 * await socketAnswers("/Users/dev/Library/Caches/encore/encored.sock"); // "yes" while the daemon runs
 */
export function socketAnswers(path: string, timeoutMs = 1000): Promise<SocketAnswer> {
  return new Promise((resolve) => {
    const socket = createConnection({ path });
    const done = (answer: SocketAnswer): void => {
      socket.destroy();
      resolve(answer);
    };
    socket.setTimeout(timeoutMs, () => done("unknown"));
    socket.once("connect", () => done("yes"));
    socket.once("error", (error: NodeJS.ErrnoException) =>
      done(NOTHING_LISTENS.has(error.code ?? "") ? "no" : "unknown"),
    );
  });
}

/**
 * Stackra file contract:
 * Purpose: `socketAnswers(path, timeoutMs?)`, whether a process accepts connections on the unix socket at `path`:
 *          `yes` when a connection opens, `no` when the socket file is missing (`ENOENT`), `refused` when the file is
 *          there but nothing accepts (`ECONNREFUSED`: a daemon that died, or one being replaced whose successor is not
 *          listening yet), and `unknown` for any other error or no answer in time. `stackra dev` asks this of the
 *          engine daemon's socket before it starts the engine (STA-3294, risk R2; review H1).
 * Boundary: opens one connection and closes it at once, writing nothing on it, so the daemon sees a client that came
 *           and went; starts and stops nothing.
 * Runtime: node
 * Governing contract: STA-3294 (question 10, risk R2: detect a running daemon, never restart it; review H1).
 */
import { createConnection } from "node:net";

import type { SocketAnswer } from "#node/engine/types/socket-answer.type";

/**
 * Whether something listens on the unix socket at `path`.
 *
 * @param path - the socket file.
 * @param timeoutMs - how long to wait for the connection (1 s by default).
 * @returns `yes`, `no`, `refused` or `unknown`.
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
    socket.once("error", (error: NodeJS.ErrnoException) => {
      if (error.code === "ENOENT") done("no");
      else if (error.code === "ECONNREFUSED") done("refused");
      else done("unknown");
    });
  });
}

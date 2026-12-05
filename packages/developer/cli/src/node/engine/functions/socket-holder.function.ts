/**
 * Stackra file contract:
 * Purpose: `socketHolder(path, deps?)`, the process id of the program holding the unix socket at `path` (the engine
 *          daemon on its `encored.sock`), or undefined when no process holds it or it cannot be told. On Linux it is
 *          read from `/proc` first, with no tool: `/proc/net/unix` names the socket's inodes by path, and the process
 *          whose `/proc/<pid>/fd` links to one of them (`socket:[<inode>]`) holds it, so a slim image without `lsof`
 *          still finds the daemon (STA-3294 review M5). Elsewhere, or when `/proc` names none, `lsof -t <path>`
 *          answers. `stackra dev` names that daemon in its refusal and reads its database settings
 *          (`engineDaemonSettings`), so it can tell a sibling's same-settings daemon from another one (risk R2).
 * Boundary: read-only: reads `/proc` files and links (only this user's processes can be read, which is all the
 *           engine daemon of this user can be), or runs `lsof` from its absolute system place (never through `PATH`),
 *           without a shell, with a 5 s limit (`statusOutput`); starts and stops nothing. A missing `lsof` or `/proc`
 *           reads as "cannot be told".
 * Runtime: node
 * Governing contract: STA-3294 (question 10, risk R2; review M5: Linux without `lsof`).
 */
import { existsSync, readdirSync, readFileSync, readlinkSync } from "node:fs";
import { join } from "node:path";

import { statusOutput } from "#node/engine/functions/status-output.function";

/**
 * The holder of the socket at `path` as `/proc` tells it, or undefined.
 *
 * @param path - the absolute socket path.
 * @param proc - the `/proc` folder.
 * @returns the lowest process id holding one of the socket's inodes.
 */
function procHolder(path: string, proc: string): number | undefined {
  let table: string;
  try {
    table = readFileSync(join(proc, "net", "unix"), "utf8");
  } catch {
    return undefined;
  }
  // `Num RefCount Protocol Flags Type St Inode Path`: the listening socket and the daemon's accepted connections
  // carry the path; a client's end carries none, so every inode named here is the daemon's.
  const inodes = new Set(
    table
      .split("\n")
      .slice(1)
      .map((line) => line.trim().split(/\s+/))
      .filter((fields) => fields.length >= 8 && fields.slice(7).join(" ") === path)
      .map((fields) => `socket:[${fields[6]}]`),
  );
  if (inodes.size === 0) return undefined;
  const pids = readdirSync(proc)
    .filter((name) => /^\d+$/.test(name))
    .map(Number)
    .toSorted((a, b) => a - b);
  for (const pid of pids) {
    let fds: string[];
    try {
      fds = readdirSync(join(proc, String(pid), "fd"));
    } catch {
      // another user's process, or one that just ended
      continue;
    }
    for (const fd of fds) {
      try {
        if (inodes.has(readlinkSync(join(proc, String(pid), "fd", fd)))) return pid;
      } catch {
        // the descriptor closed while it was read
      }
    }
  }
  return undefined;
}

/**
 * The process holding the socket.
 *
 * @param path - the absolute socket path.
 * @param deps - `proc`, the `/proc` folder (a test's fake tree), and `lsof`, the `lsof -t` answer for a path.
 * @returns its process id, or undefined.
 * @example
 * socketHolder("/Users/dev/Library/Caches/encore/encored.sock"); // 85780 while the daemon runs
 */
export function socketHolder(
  path: string,
  deps: { readonly proc?: string; readonly lsof?: (path: string) => string } = {},
): number | undefined {
  const proc = deps.proc ?? "/proc";
  const fromProc = existsSync(proc) ? procHolder(path, proc) : undefined;
  if (fromProc !== undefined) return fromProc;
  // `-t` prints one process id per line; the first is the daemon that bound it.
  const listed = (deps.lsof ?? ((socket: string) => statusOutput("lsof", ["-t", socket])))(path);
  const first = /^(\d+)$/m.exec(listed)?.[1];
  return first === undefined ? undefined : Number(first);
}

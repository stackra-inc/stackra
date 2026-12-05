/**
 * Stackra file contract:
 * Purpose: `engineDaemonSocket(env?, platform?)`, where the engine client looks for its daemon: the unix socket
 *          `encore/encored.sock` under the user cache folder Go's `os.UserCacheDir` names, which is
 *          `$HOME/Library/Caches` on macOS, `$XDG_CACHE_HOME` (when absolute) else `$HOME/.cache` on Linux and the other
 *          unix systems, and `%LocalAppData%` on Windows. An engine client that reaches a daemon there compares its
 *          settings with the daemon's and restarts it when they differ, so this socket, not a port, is where a
 *          `--postgres` run must look before it starts (STA-3294, risk R2).
 * Boundary: pure; reads only the given environment. Undefined when the environment names no home or cache folder, as
 *           then the engine cannot place its socket either. `ENCORE_CACHE_DIR` does not move the socket on macOS (the
 *           spike's incident), so it is not read.
 * Runtime: node
 * Governing contract: STA-3294 (question 10, risk R2: one daemon per machine; refuse, never restart it).
 */
import { isAbsolute, join } from "node:path";

/** The socket's place under the user cache folder. */
const SOCKET = join("encore", "encored.sock");

/**
 * The engine daemon's socket path for this environment.
 *
 * @param env - the environment the engine client would run with (`process.env` by default).
 * @param platform - the operating system (`process.platform` by default).
 * @returns the socket path, or undefined without a home or cache folder.
 * @example
 * engineDaemonSocket({ HOME: "/Users/dev" }, "darwin"); // "/Users/dev/Library/Caches/encore/encored.sock"
 */
export function engineDaemonSocket(
  env: Readonly<Record<string, string | undefined>> = process.env,
  platform: NodeJS.Platform = process.platform,
): string | undefined {
  const home = env["HOME"];
  if (platform === "win32") {
    const local = env["LocalAppData"] ?? env["LOCALAPPDATA"];
    return local === undefined || local === "" ? undefined : join(local, SOCKET);
  }
  if (platform === "darwin")
    return home === undefined || home === "" ? undefined : join(home, "Library", "Caches", SOCKET);
  // Go reads XDG_CACHE_HOME only when it is an absolute path, else the home's `.cache`.
  const xdg = env["XDG_CACHE_HOME"];
  if (xdg !== undefined && isAbsolute(xdg)) return join(xdg, SOCKET);
  return home === undefined || home === "" ? undefined : join(home, ".cache", SOCKET);
}

/**
 * Stackra file contract:
 * Purpose: `engineCacheDir(env, home, version)`, the per-user folder one engine version is delivered into, shared by
 *          every project on the machine: `$STACKRA_ENGINE_CACHE/<version>` when set, else
 *          `$XDG_CACHE_HOME/stackra/engine/<version>`, else `~/.cache/stackra/engine/<version>` (the plan's path, on
 *          macOS too, so one rule serves both systems and WSL2).
 * Boundary: pure; reads only the variables it is given. A relative `XDG_CACHE_HOME` is ignored, as the XDG base
 *           directory rules say. This folder is Stackra's; the engine's own cache is never moved.
 * Runtime: node
 * Governing contract: amendment 2026-12-04 loop 1, step 8; questionnaire V5 (`~/.cache/stackra/engine/<version>/`).
 */
import { isAbsolute, join } from "node:path";

/**
 * The cache folder of one engine version.
 *
 * @param env - the environment to read (`process.env`).
 * @param home - the user's home folder (`os.homedir()`).
 * @param version - the engine version.
 * @example
 * engineCacheDir({}, "/home/ana", "1.58.10"); // "/home/ana/.cache/stackra/engine/1.58.10"
 */
export function engineCacheDir(
  env: Readonly<Record<string, string | undefined>>,
  home: string,
  version: string,
): string {
  const own = env["STACKRA_ENGINE_CACHE"];
  if (own !== undefined && own !== "") return join(own, version);
  const xdg = env["XDG_CACHE_HOME"];
  const base = xdg !== undefined && isAbsolute(xdg) ? xdg : join(home, ".cache");
  return join(base, "stackra", "engine", version);
}

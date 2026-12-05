/**
 * Stackra file contract:
 * Purpose: `engineCacheBase(env, home)`, the user folder the engine cache lives in and whether it is the default:
 *          `STACKRA_ENGINE_CACHE` when set (the cache sits directly in it), else `XDG_CACHE_HOME`, else `~/.cache`
 *          (the default, under which the cache is `stackra/engine/`).
 * Boundary: pure; reads only the variables it is given. A relative `STACKRA_ENGINE_CACHE` is refused, so the cache and
 *           its lock never move with the working folder; a relative `XDG_CACHE_HOME` is ignored, as the XDG base
 *           directory rules say. `secureEngineCache` decides how strictly the base is checked from `defaultBase`.
 * Runtime: node
 * Governing contract: STA-3270 (the per-user engine cache, `~/.cache/stackra/engine/<version>/`).
 */
import { isAbsolute, join } from "node:path";

import { EngineUnavailableError } from "#node/engine/errors/engine-unavailable.error";

/**
 * The cache's base folder.
 *
 * @param env - the environment to read (`process.env`).
 * @param home - the user's home folder (`os.homedir()`).
 * @throws EngineUnavailableError when `STACKRA_ENGINE_CACHE` is a relative path.
 * @example
 * engineCacheBase({}, "/home/ana"); // { base: "/home/ana/.cache", own: false, defaultBase: true }
 */
export function engineCacheBase(
  env: Readonly<Record<string, string | undefined>>,
  home: string,
): { readonly base: string; readonly own: boolean; readonly defaultBase: boolean } {
  const own = env["STACKRA_ENGINE_CACHE"];
  if (own !== undefined && own !== "") {
    if (!isAbsolute(own))
      throw new EngineUnavailableError(`STACKRA_ENGINE_CACHE must be an absolute path, not ${own}`);
    return { base: own, own: true, defaultBase: false };
  }
  const xdg = env["XDG_CACHE_HOME"];
  if (xdg !== undefined && isAbsolute(xdg)) return { base: xdg, own: false, defaultBase: false };
  return { base: join(home, ".cache"), own: false, defaultBase: true };
}

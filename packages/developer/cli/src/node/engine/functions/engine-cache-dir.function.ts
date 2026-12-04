/**
 * Stackra file contract:
 * Purpose: `engineCacheDir(env, home, version)`, the per-user folder one engine version is delivered into, shared by
 *          every project on the machine: `$STACKRA_ENGINE_CACHE/<version>` when set, else
 *          `$XDG_CACHE_HOME/stackra/engine/<version>`, else `~/.cache/stackra/engine/<version>` (the plan's path, on
 *          macOS too, so one rule serves both systems and WSL2). The base folder comes from `engineCacheBase`.
 * Boundary: pure; reads only the variables it is given. A relative `STACKRA_ENGINE_CACHE` is refused and a relative
 *           `XDG_CACHE_HOME` ignored (`engineCacheBase`). This folder is Stackra's; the engine's own cache is never
 *           moved.
 * Runtime: node
 * Governing contract: STA-3270 (the per-user engine cache, `~/.cache/stackra/engine/<version>/`).
 */
import { join } from "node:path";

import { engineCacheBase } from "#node/engine/functions/engine-cache-base.function";

/**
 * The cache folder of one engine version.
 *
 * @param env - the environment to read (`process.env`).
 * @param home - the user's home folder (`os.homedir()`).
 * @param version - the engine version.
 * @throws EngineUnavailableError when `STACKRA_ENGINE_CACHE` is a relative path.
 * @example
 * engineCacheDir({}, "/home/ana", "1.58.10"); // "/home/ana/.cache/stackra/engine/1.58.10"
 */
export function engineCacheDir(
  env: Readonly<Record<string, string | undefined>>,
  home: string,
  version: string,
): string {
  const { base, own } = engineCacheBase(env, home);
  return own ? join(base, version) : join(base, "stackra", "engine", version);
}

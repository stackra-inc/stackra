/**
 * Stackra file contract:
 * Purpose: `secureEngineCache(place, create)`, makes sure nobody but the current user can change what the engine cache
 *          holds, before anything in it is trusted. The base folder (`engineCacheBase`) must be owned by the user;
 *          unless it is the default `~/.cache`, it must also be a real folder (not a symlink) that neither the group
 *          nor others may write. Every folder Stackra owns below it (`stackra/`, `stackra/engine/`, the version folder)
 *          is created with mode 0700 when `create` is set, and must be a real folder owned by the user that neither the
 *          group nor others may write. Returns whether the version folder exists.
 * Boundary: synchronous (`readDeliveredEngine` and `engineRun` are). Creates folders only when `create` is set, never
 *           changes the mode of an existing one: a folder that fails is refused by path with what is wrong, so the user
 *           fixes it knowingly. On a system without user ids (Windows, which Stackra refuses earlier) it checks nothing.
 * Runtime: node
 * Governing contract: STA-3270 (review finding M3: the cache folder must be trusted before its contents are).
 */
import { lstatSync, mkdirSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";

import { EngineUnavailableError } from "#node/engine/errors/engine-unavailable.error";
import type { EnginePlace } from "#node/engine/types/engine-place.type";

/** Group- or other-writable mode bits. */
const SHARED_WRITE = 0o022;

/** Refuses folder `path` for `why`, with the way out. */
function refuse(path: string, why: string): never {
  throw new EngineUnavailableError(
    `the engine cache folder ${path} ${why}, so Stackra will not trust what it holds: ` +
      "fix it, or set STACKRA_ENGINE_CACHE to a folder only you can write",
  );
}

/**
 * Checks (and with `create`, makes) the cache folders.
 *
 * @param place - the pinned engine's places (`enginePlace`).
 * @param create - make missing folders (mode 0700) instead of reporting the version folder as missing.
 * @throws EngineUnavailableError when a folder is owned by another user, writable by the group or others, or a
 *         symlink where one is not allowed.
 * @example
 * if (secureEngineCache(enginePlace(), false)) readDeliveredEngine(place);
 */
export function secureEngineCache(place: EnginePlace, create: boolean): boolean {
  const uid = process.getuid?.();
  if (uid === undefined) return true;
  if (create) mkdirSync(place.base, { recursive: true, mode: 0o700 });
  let base;
  try {
    // The default ~/.cache may be a link to elsewhere (a common dotfiles setup), so it is followed; any other base is not.
    base = place.defaultBase ? statSync(place.base) : lstatSync(place.base);
  } catch {
    return false;
  }
  if (base.uid !== uid) refuse(place.base, "belongs to another user");
  if (!place.defaultBase) {
    if (base.isSymbolicLink()) refuse(place.base, "is a symbolic link");
    if ((base.mode & SHARED_WRITE) !== 0) refuse(place.base, "is writable by other users");
  }

  // Each folder from the base down to the version folder is Stackra's own.
  let path = place.base;
  for (const part of relative(place.base, place.dir).split(sep)) {
    path = join(path, part);
    if (create) {
      try {
        mkdirSync(path, { mode: 0o700 });
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
      }
    }
    let stats;
    try {
      stats = lstatSync(path);
    } catch {
      return false;
    }
    if (stats.isSymbolicLink()) refuse(path, "is a symbolic link");
    if (!stats.isDirectory()) refuse(path, "is not a folder");
    if (stats.uid !== uid) refuse(path, "belongs to another user");
    if ((stats.mode & SHARED_WRITE) !== 0) refuse(path, "is writable by other users");
  }
  return true;
}

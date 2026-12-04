/**
 * Stackra file contract:
 * Purpose: `withEngineLock(lock, work, options?)`, runs `work` while holding a lock folder, so two Stackra runs that
 *          deliver the same engine version at once (two terminals, two checkouts) never write the same files: the
 *          second waits, then finds the engine already delivered. The holder touches the lock every `heartbeatMs`
 *          while it works, so a slow download never looks abandoned. A lock is taken over only when both hold: it is
 *          stale (untouched for `staleMs`) and its owner process is gone (or it never recorded one).
 * Boundary: creates and removes lock folders and their `owner` file only. Taking the lock is atomic: the folder is
 *           made under a private name with its `owner` file inside, then renamed onto the lock path, which fails while
 *           another lock is there. Taking over is atomic too: the stale lock is renamed to a private name first (only
 *           one waiter can win that rename) and checked again there; a live lock moved by mistake is put back. The lock
 *           is released only by the run that holds it (checked by a random token), also when `work` throws.
 * Runtime: node
 * Governing contract: STA-3270 ("safe under two concurrent runs"; review finding M2).
 */
import { randomUUID } from "node:crypto";
import {
  mkdirSync,
  readFileSync,
  renameSync,
  rmSync,
  statSync,
  utimesSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";

import { EngineUnavailableError } from "#node/engine/errors/engine-unavailable.error";

/** What the `owner` file of a lock records. */
type LockOwner = { readonly pid: number; readonly token: string };

/** Whether process `pid` still runs on this machine. */
function alive(pid: number): boolean {
  try {
    // Signal 0 checks for the process without touching it; EPERM means it exists under another user.
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return (error as NodeJS.ErrnoException).code === "EPERM";
  }
}

/** The holder recorded in lock folder `path`, or undefined when it has none or cannot be read. */
function ownerOf(path: string): LockOwner | undefined {
  try {
    return JSON.parse(readFileSync(join(path, "owner"), "utf8")) as LockOwner;
  } catch {
    return undefined;
  }
}

/** How long ago lock folder `path` was last touched, or undefined when it is gone. */
function ageOf(path: string): number | undefined {
  try {
    return Date.now() - statSync(path).mtimeMs;
  } catch {
    return undefined;
  }
}

/** Takes the lock if it is free: a private folder holding the owner file, renamed onto the lock path in one step. */
function tryTake(lock: string, token: string): boolean {
  const own = `${lock}.new-${token}`;
  mkdirSync(own, { mode: 0o700 });
  writeFileSync(join(own, "owner"), JSON.stringify({ pid: process.pid, token }));
  try {
    renameSync(own, lock);
    return true;
  } catch (error) {
    rmSync(own, { recursive: true, force: true });
    const code = (error as NodeJS.ErrnoException).code;
    // A folder cannot be renamed onto a folder that holds files: the lock is taken.
    if (code === "ENOTEMPTY" || code === "EEXIST" || code === "EISDIR" || code === "EPERM")
      return false;
    throw error;
  }
}

/**
 * Removes the lock if it is still the abandoned one judged: renamed to a private name first, so two waiters cannot
 * both remove it, then checked again there. A lock that turned out to be someone's live one is put back.
 */
function takeOver(
  lock: string,
  judged: LockOwner | undefined,
  staleMs: number,
  token: string,
): void {
  const moved = `${lock}.stale-${token}`;
  try {
    renameSync(lock, moved);
  } catch {
    return; // another waiter moved it first, or its holder released it: just try again
  }
  const owner = ownerOf(moved);
  const sameLock = owner?.token === judged?.token;
  const stillAbandoned =
    (ageOf(moved) ?? 0) > staleMs && (owner === undefined || !alive(owner.pid));
  if (sameLock && stillAbandoned) {
    rmSync(moved, { recursive: true, force: true });
    return;
  }
  // Moved a live lock by mistake (it was replaced between our look and our rename): put it back.
  try {
    renameSync(moved, lock);
  } catch {
    // The path was taken meanwhile; leave the moved lock for its holder's release to clean up by token.
  }
}

/**
 * Runs `work` under the lock.
 *
 * @param lock - the lock folder (beside the version's cache folder).
 * @param work - what needs the lock.
 * @param options - `waitMs` before giving up (default 15 minutes), `pollMs` between tries (500), `staleMs` after which
 *                  an untouched lock whose owner is gone is taken over (60 s), `heartbeatMs` between the holder's
 *                  touches (10 s).
 * @throws EngineUnavailableError when another run holds the lock for longer than `waitMs`.
 * @example
 * await withEngineLock(`${dir}.lock`, () => deliver());
 */
export async function withEngineLock<T>(
  lock: string,
  work: () => Promise<T>,
  options: {
    readonly waitMs?: number;
    readonly pollMs?: number;
    readonly staleMs?: number;
    readonly heartbeatMs?: number;
  } = {},
): Promise<T> {
  const { waitMs = 15 * 60_000, pollMs = 500, staleMs = 60_000, heartbeatMs = 10_000 } = options;
  const token = randomUUID();
  const started = Date.now();
  while (!tryTake(lock, token)) {
    const owner = ownerOf(lock);
    const age = ageOf(lock);
    if (age === undefined) continue; // released between our tries: try again at once
    if (age > staleMs && (owner === undefined || !alive(owner.pid))) {
      takeOver(lock, owner, staleMs, token);
      continue;
    }
    if (Date.now() - started > waitMs)
      throw new EngineUnavailableError(
        `another Stackra run (process ${owner?.pid ?? "unknown"}) is still delivering the engine into the cache ` +
          `(lock ${lock}); wait for it, or remove that folder if no such run exists`,
      );
    await sleep(pollMs);
  }
  // The heartbeat keeps a long download from looking abandoned; it never keeps the process alive on its own.
  const heartbeat = setInterval(() => {
    try {
      if (ownerOf(lock)?.token === token) {
        const now = new Date();
        utimesSync(lock, now, now);
      }
    } catch {
      // The lock folder is gone: nothing to touch.
    }
  }, heartbeatMs);
  heartbeat.unref();
  try {
    return await work();
  } finally {
    clearInterval(heartbeat);
    // Release only our own lock: never one another run took over after ours.
    if (ownerOf(lock)?.token === token) rmSync(lock, { recursive: true, force: true });
  }
}

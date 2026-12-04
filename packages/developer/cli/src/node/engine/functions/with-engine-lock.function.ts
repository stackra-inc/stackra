/**
 * Stackra file contract:
 * Purpose: `withEngineLock(lock, work, options?)`, runs `work` while holding a lock folder, so two Stackra runs that
 *          deliver the same engine version at once (two terminals, two checkouts) never write the same files: the
 *          second waits, then finds the engine already delivered. A lock left by a run that died (its process is gone,
 *          or it is older than `staleMs`) is taken over.
 * Boundary: creates and removes the lock folder and its `owner` file only. `mkdir` is the atomic step: exactly one
 *           run creates the folder. The lock is released only by the run that holds it (checked by a random token),
 *           also when `work` throws.
 * Runtime: node
 * Governing contract: amendment 2026-12-04 loop 1, step 8 ("safe under two concurrent runs").
 */
import { randomUUID } from "node:crypto";
import { mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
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

/** The holder of `lock`, or undefined when its `owner` file is missing or unreadable (a run caught mid-create). */
function ownerOf(lock: string): LockOwner | undefined {
  try {
    return JSON.parse(readFileSync(join(lock, "owner"), "utf8")) as LockOwner;
  } catch {
    return undefined;
  }
}

/**
 * Runs `work` under the lock.
 *
 * @param lock - the lock folder (beside the version's cache folder).
 * @param work - what needs the lock.
 * @param options - `waitMs` before giving up (default 15 minutes, a slow download), `pollMs` between tries (500),
 *                  `staleMs` after which a held lock is taken over (30 minutes).
 * @throws EngineUnavailableError when another live run holds the lock for longer than `waitMs`.
 * @example
 * await withEngineLock(`${dir}.lock`, () => deliver());
 */
export async function withEngineLock<T>(
  lock: string,
  work: () => Promise<T>,
  options: { readonly waitMs?: number; readonly pollMs?: number; readonly staleMs?: number } = {},
): Promise<T> {
  const { waitMs = 15 * 60_000, pollMs = 500, staleMs = 30 * 60_000 } = options;
  const token = randomUUID();
  const started = Date.now();
  for (;;) {
    try {
      mkdirSync(lock);
      writeFileSync(join(lock, "owner"), JSON.stringify({ pid: process.pid, token }));
      break;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
    }
    const owner = ownerOf(lock);
    let age: number;
    try {
      age = Date.now() - statSync(lock).mtimeMs;
    } catch {
      continue; // released between our mkdir and stat: try again at once
    }
    // A dead holder, or one far past any download's length, left the lock behind; an owner-less lock gets a grace
    // period first, since its creator may be between mkdir and writing the owner file.
    const dead = owner !== undefined ? !alive(owner.pid) : age > pollMs * 4;
    if (dead || age > staleMs) {
      rmSync(lock, { recursive: true, force: true });
      continue;
    }
    if (Date.now() - started > waitMs)
      throw new EngineUnavailableError(
        `another Stackra run (process ${owner?.pid ?? "unknown"}) is still delivering the engine into the cache ` +
          `(lock ${lock}); wait for it, or remove that folder if no such run exists`,
      );
    await sleep(pollMs);
  }
  try {
    return await work();
  } finally {
    // Release only our own lock: a takeover after we were judged stale must not be undone by us.
    if (ownerOf(lock)?.token === token) rmSync(lock, { recursive: true, force: true });
  }
}

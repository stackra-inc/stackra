/**
 * Stackra file contract:
 * Purpose: unit tests of `withEngineLock`: work runs one at a time, the lock is released when work throws, a lock
 *          is taken over only when it is stale and its process is gone (two waiters then still run one at a time), a
 *          live holder is never taken over however old its lock looks, the holder's heartbeat keeps its lock fresh,
 *          and a live holder past the wait is reported with its process id and the lock's path.
 * Boundary: test only; lock folders live in the OS temp directory.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); STA-3270 (two concurrent runs; review finding M2).
 */
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  statSync,
  utimesSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";

import { afterEach, beforeEach, describe, expect, it } from "@stackra/testing";

import { withEngineLock } from "#node/engine/functions/with-engine-lock.function";

let work: string;
let lock: string;

beforeEach(() => {
  work = mkdtempSync(join(tmpdir(), "stackra-engine-lock-"));
  lock = join(work, "1.58.10.lock");
});

afterEach(() => {
  rmSync(work, { recursive: true, force: true });
});

describe("withEngineLock", () => {
  it("runs work one at a time and releases the lock, also after a throw", async () => {
    const order: string[] = [];
    const job = (name: string) => async () => {
      order.push(`${name} start`);
      await sleep(40);
      order.push(`${name} end`);
    };
    await Promise.all([
      withEngineLock(lock, job("a"), { pollMs: 10 }),
      withEngineLock(lock, job("b"), { pollMs: 10 }),
    ]);
    expect(order).toEqual(["a start", "a end", "b start", "b end"]);
    await expect(
      withEngineLock(lock, async () => {
        throw new Error("boom");
      }),
    ).rejects.toThrow("boom");
    expect(existsSync(lock)).toBe(false);
  });

  it("takes over a lock only when it is stale and its process is gone, one waiter at a time", async () => {
    mkdirSync(lock);
    // No process has this id: process ids stop far below it.
    writeFileSync(join(lock, "owner"), JSON.stringify({ pid: 2 ** 30, token: "old" }));
    // Fresh, though dead: not taken yet.
    await expect(
      withEngineLock(lock, async () => "ran", { pollMs: 10, waitMs: 60, staleMs: 60_000 }),
    ).rejects.toThrow(/still delivering/);
    // Stale and dead: two waiters take it over, and still run one after the other.
    const old = new Date(Date.now() - 120_000);
    utimesSync(lock, old, old);
    const order: string[] = [];
    const job = (name: string) => async () => {
      order.push(`${name} start`);
      await sleep(40);
      order.push(`${name} end`);
    };
    await Promise.all([
      withEngineLock(lock, job("a"), { pollMs: 5, staleMs: 1000 }),
      withEngineLock(lock, job("b"), { pollMs: 5, staleMs: 1000 }),
    ]);
    // Never interleaved: one job starts and ends before the other starts.
    expect(order.map((step) => step.split(" ")[1])).toEqual(["start", "end", "start", "end"]);
    expect(order[0]?.split(" ")[0]).toBe(order[1]?.split(" ")[0]);
  });

  it("never takes over a live holder, however old its lock looks", async () => {
    mkdirSync(lock);
    writeFileSync(join(lock, "owner"), JSON.stringify({ pid: process.pid, token: "live" }));
    const old = new Date(Date.now() - 120_000);
    utimesSync(lock, old, old);
    await expect(
      withEngineLock(lock, async () => "ran", { pollMs: 10, waitMs: 80, staleMs: 1 }),
    ).rejects.toThrow(/still delivering/);
    expect(existsSync(lock)).toBe(true);
  });

  it("keeps its own lock fresh while the work runs", async () => {
    let touched = 0;
    await withEngineLock(
      lock,
      async () => {
        const before = statSync(lock).mtimeMs;
        const old = new Date(Date.now() - 120_000);
        utimesSync(lock, old, old);
        await sleep(80);
        touched = statSync(lock).mtimeMs - (before - 120_000);
      },
      { heartbeatMs: 20 },
    );
    // The heartbeat moved the time forward again from the two-minute-old value we set.
    expect(touched).toBeGreaterThan(60_000);
  });

  it("names a live holder that outlasts the wait", async () => {
    mkdirSync(lock);
    writeFileSync(join(lock, "owner"), JSON.stringify({ pid: process.pid, token: "other" }));
    await expect(
      withEngineLock(lock, async () => "ran", { pollMs: 10, waitMs: 50 }),
    ).rejects.toThrow(new RegExp(`process ${process.pid}.*${lock.replaceAll(/[.]/g, "\\.")}`));
    // Not ours: the holder's lock stays.
    expect(existsSync(lock)).toBe(true);
  });
});

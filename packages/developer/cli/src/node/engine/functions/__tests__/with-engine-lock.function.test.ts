/**
 * Stackra file contract:
 * Purpose: unit tests of `withEngineLock`: work runs one at a time, the lock is released when work throws, a lock
 *          left by a process that no longer exists is taken over, and a live holder past the wait is reported with
 *          its process id and the lock's path.
 * Boundary: test only; lock folders live in the OS temp directory.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); amendment 2026-12-04 loop 1, step 8 (two concurrent runs).
 */
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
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

  it("takes over a lock whose process is gone", async () => {
    mkdirSync(lock);
    // No process has this id: process ids stop far below it.
    writeFileSync(join(lock, "owner"), JSON.stringify({ pid: 2 ** 30, token: "old" }));
    expect(await withEngineLock(lock, async () => "ran", { pollMs: 10 })).toBe("ran");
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

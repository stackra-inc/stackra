/**
 * Stackra file contract:
 * Purpose: unit tests of the dev session record (re-review N1): `writeDevSession` records the pid, the member folder,
 *          the start time and the gateway port, and its remover deletes only its own record; `liveDevSession` answers
 *          the record only for an alive `stackra dev` process whose working folder and record are this member's, and
 *          nothing for no record, a broken one, a dead process (a stale record), a reused pid running another
 *          program, a `stackra dev` of another folder, or a record copied from another repository; the record keeps
 *          the database mode (`docker` by default, `postgres` with the server and no password, STA-3294), and a
 *          record with an unknown mode, or a `postgres` mode without its server, is no session.
 * Boundary: test only; the member is a temp folder and the process questions are fakes, except one case that checks
 *           this test process as the live one.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); STA-3299 (re-review N1); STA-3294 (question 10).
 */
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "@stackra/testing";

import { DEV_SESSION_FILE } from "#node/dev-session/constants/dev-session-file.constant";
import { liveDevSession } from "#node/dev-session/functions/live-dev-session.function";
import { writeDevSession } from "#node/dev-session/functions/write-dev-session.function";

let member: string;

beforeEach(() => {
  member = realpathSync(mkdtempSync(join(tmpdir(), "stackra-dev-session-")));
});

afterEach(() => {
  rmSync(member, { recursive: true, force: true });
});

/** Process answers for a live `stackra dev` of `folder`. */
const live = (folder: string) => ({
  alive: () => true,
  command: () => "node /repo/node_modules/.bin/stackra dev --verbose",
  folder: () => folder,
});

describe("dev session record", () => {
  it("records the run and removes only its own record", () => {
    const remove = writeDevSession(member, 4010, 4242);
    const record = JSON.parse(readFileSync(join(member, DEV_SESSION_FILE), "utf8")) as Record<
      string,
      unknown
    >;
    expect(record).toMatchObject({ version: 1, pid: 4242, cwd: member, gatewayPort: 4010 });
    expect(typeof record["startedAt"]).toBe("string");
    // A newer run took the record over: the older run's remover leaves it.
    writeDevSession(member, 4010, 5151);
    remove();
    expect(JSON.parse(readFileSync(join(member, DEV_SESSION_FILE), "utf8"))).toMatchObject({
      pid: 5151,
    });
    writeDevSession(member, 4010, 4242)();
    expect(() => readFileSync(join(member, DEV_SESSION_FILE))).toThrow();
  });

  it("records the database mode: docker by default, postgres with its server and no password", () => {
    writeDevSession(member, 4000, 4242);
    expect(liveDevSession(member, live(member))?.mode).toBe("docker");
    writeDevSession(member, 4000, 4242, "postgresql://127.0.0.1:55433/postgres");
    const text = readFileSync(join(member, DEV_SESSION_FILE), "utf8");
    expect(JSON.parse(text)).toMatchObject({
      mode: "postgres",
      postgres: "postgresql://127.0.0.1:55433/postgres",
    });
    expect(text).not.toMatch(/@|password/);
    expect(liveDevSession(member, live(member))?.postgres).toBe(
      "postgresql://127.0.0.1:55433/postgres",
    );
  });

  it("answers nothing for an unknown mode or a postgres mode without its server", () => {
    const base = { version: 1, pid: 4242, cwd: member, startedAt: "2026-12-05", gatewayPort: 4000 };
    for (const record of [
      { ...base, mode: "kubernetes" },
      { ...base, mode: "postgres" },
    ])
      expect(liveDevSession(member, { ...live(member), read: () => record })).toBeUndefined();
    expect(liveDevSession(member, { ...live(member), read: () => base })?.pid).toBe(4242);
  });

  it("answers a live stackra dev of this member", () => {
    writeDevSession(member, 4000, 4242);
    expect(liveDevSession(member, live(member))?.gatewayPort).toBe(4000);
  });

  it("answers this very process when it holds the record and runs here", () => {
    writeDevSession(member, 4000);
    // The test process is alive; its command line and folder are the caller's to give.
    expect(
      liveDevSession(member, { command: () => "stackra dev", folder: () => member })?.pid,
    ).toBe(process.pid);
  });

  it("answers nothing for no record, a broken one, or a stale one whose process is gone", () => {
    expect(liveDevSession(member, live(member))).toBeUndefined();
    mkdirSync(join(member, ".stackra"), { recursive: true });
    writeFileSync(join(member, DEV_SESSION_FILE), "{ not json");
    expect(liveDevSession(member, live(member))).toBeUndefined();
    writeDevSession(member, 4000, 4242);
    expect(liveDevSession(member, { ...live(member), alive: () => false })).toBeUndefined();
  });

  it("answers nothing for a reused pid running another program, or a stackra dev of another folder", () => {
    writeDevSession(member, 4000, 4242);
    expect(
      liveDevSession(member, { ...live(member), command: () => "/usr/bin/vim notes" }),
    ).toBeUndefined();
    expect(liveDevSession(member, live("/repo-a/services/shop"))).toBeUndefined();
  });

  it("answers nothing for a record copied from another repository", () => {
    mkdirSync(join(member, ".stackra"), { recursive: true });
    writeFileSync(
      join(member, DEV_SESSION_FILE),
      JSON.stringify({
        version: 1,
        pid: 4242,
        cwd: "/repo-a/services/shop",
        startedAt: "2026-12-05T08:00:00.000Z",
        gatewayPort: 4000,
      }),
    );
    expect(liveDevSession(member, live("/repo-a/services/shop"))).toBeUndefined();
  });
});

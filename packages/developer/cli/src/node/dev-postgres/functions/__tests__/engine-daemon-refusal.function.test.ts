/**
 * Stackra file contract:
 * Purpose: unit tests of the running-daemon rule of `stackra dev --postgres` (STA-3294, risk R2): `engineDaemonRefusal`
 *          lets the run go on with no daemon on the socket (or no socket place) and with a daemon holding exactly this
 *          run's four settings, and refuses, in one line naming the daemon's pid and never the password, a daemon on
 *          the engine's Docker driver, one with another password, one whose settings cannot be read, and a socket that
 *          cannot be told. Also: `engineDaemonSocket` places the socket as Go's user cache folder does on each system;
 *          `socketAnswers` tells a listening socket, a missing one and a stale file apart; `engineDaemonSettings` reads
 *          only the four settings from a real child process's environment.
 * Boundary: test only; the refusal's machine inputs are fakes. The socket case listens on a unix socket in a temporary
 *           folder; the settings case starts one idle node child with three made-up settings and stops it after.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); STA-3294 (question 10, risk R2).
 */
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { describe, expect, it } from "@stackra/testing";

import { devPostgresEngineEnv } from "#node/dev-postgres/functions/dev-postgres-engine-env.function";
import { engineDaemonRefusal } from "#node/dev-postgres/functions/engine-daemon-refusal.function";
import { parseDevPostgresUrl } from "#node/dev-postgres/functions/parse-dev-postgres-url.function";
import { engineDaemonSettings } from "#node/engine/functions/engine-daemon-settings.function";
import { engineDaemonSocket } from "#node/engine/functions/engine-daemon-socket.function";
import { socketAnswers } from "#node/engine/functions/socket-answers.function";

/** The run's password, which no line may hold. */
const SECRET = "run-pw";

/** The run's dev Postgres. */
const POSTGRES = parseDevPostgresUrl(`postgresql://postgres:${SECRET}@127.0.0.1:55433/postgres`);

/** Machine inputs for a daemon on the socket, as process `pid`, holding `settings`. */
const daemon = (
  pid: number | undefined,
  settings: Readonly<Record<string, string>> | undefined,
) => ({
  socket: () => "/home/dev/.cache/encore/encored.sock",
  answers: async () => "yes" as const,
  holder: () => pid,
  settings: () => settings,
});

describe(engineDaemonRefusal, () => {
  it("goes on when no daemon answers, or the environment has no socket place", async () => {
    expect(
      await engineDaemonRefusal(POSTGRES, { ...daemon(1, {}), answers: async () => "no" }),
    ).toBeUndefined();
    expect(
      await engineDaemonRefusal(POSTGRES, { ...daemon(1, {}), socket: () => undefined }),
    ).toBeUndefined();
  });

  it("goes on with a daemon started with exactly this run's settings: the client restarts nothing", async () => {
    expect(
      await engineDaemonRefusal(POSTGRES, daemon(4242, devPostgresEngineEnv(POSTGRES))),
    ).toBeUndefined();
  });

  it("refuses the machine's shared daemon on the Docker driver, naming its pid, never the password", async () => {
    const line = await engineDaemonRefusal(POSTGRES, daemon(85_780, {}));
    expect(line).toBe(
      "stackra dev --postgres: an engine daemon (pid 85780) is already running without this Postgres, and this run would restart it for every app on this machine; stop the running `stackra dev` sessions and that daemon, or run `stackra dev` without --postgres",
    );
    expect(line).not.toContain(SECRET);
    expect(line?.split("\n")).toHaveLength(1);
  });

  it("refuses a daemon with another password, unreadable settings, or a socket that cannot be told", async () => {
    const other = { ...devPostgresEngineEnv(POSTGRES), ENCORE_SQLDB_PASSWORD: "other" };
    expect(await engineDaemonRefusal(POSTGRES, daemon(7, other))).toContain("(pid 7)");
    expect(await engineDaemonRefusal(POSTGRES, daemon(7, undefined))).toContain("(pid 7)");
    const unknown = await engineDaemonRefusal(POSTGRES, {
      ...daemon(undefined, undefined),
      answers: async () => "unknown",
    });
    expect(unknown).toMatch(/^stackra dev --postgres: an engine daemon is already running/);
  });
});

describe(engineDaemonSocket, () => {
  it("places the socket in the user cache folder of each system", () => {
    expect(engineDaemonSocket({ HOME: "/Users/dev" }, "darwin")).toBe(
      "/Users/dev/Library/Caches/encore/encored.sock",
    );
    expect(engineDaemonSocket({ HOME: "/home/dev" }, "linux")).toBe(
      "/home/dev/.cache/encore/encored.sock",
    );
    expect(engineDaemonSocket({ HOME: "/home/dev", XDG_CACHE_HOME: "/xdg" }, "linux")).toBe(
      "/xdg/encore/encored.sock",
    );
    // Go reads XDG_CACHE_HOME only when it is absolute.
    expect(engineDaemonSocket({ HOME: "/home/dev", XDG_CACHE_HOME: "rel" }, "linux")).toBe(
      "/home/dev/.cache/encore/encored.sock",
    );
    expect(engineDaemonSocket({}, "linux")).toBeUndefined();
  });
});

describe(socketAnswers, () => {
  it("tells a listening socket, a missing one and a stale file apart", async () => {
    // A short folder: a unix socket path has a limit of about 104 bytes.
    const folder = mkdtempSync(join(tmpdir(), "sk-"));
    const path = join(folder, "d.sock");
    const server = createServer();
    try {
      await new Promise<void>((resolve) => {
        server.listen(path, resolve);
      });
      expect(await socketAnswers(path)).toBe("yes");
      await new Promise<void>((resolve) => {
        server.close(() => resolve());
      });
      expect(await socketAnswers(path)).toBe("no");
      // A plain file where the socket was: nothing can accept on it.
      writeFileSync(path, "");
      expect(await socketAnswers(path)).not.toBe("yes");
      expect(await socketAnswers(join(folder, "missing.sock"))).toBe("no");
    } finally {
      rmSync(folder, { recursive: true, force: true });
    }
  });
});

describe(engineDaemonSettings, () => {
  it("reads only the four settings from a running process's environment", async () => {
    // This test's own node, idle for 30 s: a program of this user, whose environment the system lets `ps` read.
    const child = spawn(process.execPath, ["-e", "setTimeout(() => {}, 30000)"], {
      env: {
        ENCORE_SQLDB_HOST: "127.0.0.1:55433",
        ENCORE_SQLDB_USER: "postgres",
        ENCORE_SQLDB_DATABASE: "postgres",
        UNRELATED_TOKEN: "never-read",
      },
      stdio: "ignore",
    });
    try {
      await new Promise<void>((resolve) => {
        setTimeout(resolve, 200);
      });
      expect(engineDaemonSettings(child.pid as number)).toEqual({
        ENCORE_SQLDB_HOST: "127.0.0.1:55433",
        ENCORE_SQLDB_USER: "postgres",
        ENCORE_SQLDB_DATABASE: "postgres",
      });
    } finally {
      child.kill();
    }
  });
});

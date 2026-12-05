/**
 * Stackra file contract:
 * Purpose: unit tests of the running-daemon rule of `stackra dev` (STA-3294, risk R2; review H1, M1, M5, L1, L6):
 *          `engineDaemonRefusal` in the `--postgres` mode goes on with no socket file (or no socket place) and with a
 *          daemon holding exactly this run's four settings, a sibling's still starting included (found on a later
 *          probe); it refuses, in one line naming the pid, never the password and never asking to stop the daemon, a
 *          daemon on the Docker driver, one with another password and one whose settings cannot be read; a socket
 *          that keeps refusing (a daemon may be restarting) is probed again after a wait and then refused. In the
 *          default mode it refuses only a daemon holding a `--postgres` server. Also: `engineDaemonSocket` places the
 *          socket as Go's user cache folder does; `socketAnswers` tells a listening socket, a missing one and a refused
 *          one apart; `socketHolder` finds the holder through a `/proc` tree without `lsof`; `engineDaemonSettings`
 *          reads only the four settings from a real child process, a password with spaces included.
 * Boundary: test only; the refusal's machine inputs are fakes and its waits are instant. The socket case listens on a
 *           unix socket in a temporary folder; the `/proc` case builds a fake tree there; the settings case starts one
 *           idle node child with made-up settings and stops it after.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); STA-3294 (question 10, risk R2; review H1, M1, M5, L1, L6).
 */
import { spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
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
import { socketHolder } from "#node/engine/functions/socket-holder.function";
import type { SocketAnswer } from "#node/engine/types/socket-answer.type";

/** The run's password, which no line may hold. */
const SECRET = "run-pw";

/** The run's dev Postgres. */
const POSTGRES = parseDevPostgresUrl(`postgresql://postgres:${SECRET}@127.0.0.1:55433/postgres`);

/** An `lsof` that finds nothing, as on an image without it. */
const noLsof = (): string => "";

/** The socket every fake daemon answers on. */
const SOCKET = "/home/dev/.cache/encore/encored.sock";

/** Machine inputs for a daemon on the socket, as process `pid`, holding `settings`; waits are instant. */
const daemon = (
  pid: number | undefined,
  settings: Readonly<Record<string, string>> | undefined,
) => ({
  socket: () => SOCKET,
  answers: async (): Promise<SocketAnswer> => "yes",
  holder: () => pid,
  settings: () => settings,
  wait: async () => {},
});

/**
 * Answers that follow `sequence`, then repeat its last one.
 *
 * @param sequence - the answers, in probe order.
 * @returns the fake, and how often it was asked.
 */
function answering(...sequence: SocketAnswer[]) {
  const asked = { count: 0 };
  return {
    asked,
    answers: async (): Promise<SocketAnswer> => {
      asked.count += 1;
      return sequence[Math.min(asked.count, sequence.length) - 1] ?? "no";
    },
  };
}

describe("engineDaemonRefusal in the --postgres mode", () => {
  it("goes on when there is no socket file, or the environment has no socket place", async () => {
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

  it("finds a sibling's same-settings daemon that is still starting, rather than refusing it (M5)", async () => {
    const { asked, answers } = answering("unknown", "refused", "yes");
    let holderAsked = 0;
    const line = await engineDaemonRefusal(POSTGRES, {
      ...daemon(undefined, devPostgresEngineEnv(POSTGRES)),
      answers,
      // The holder shows only once the daemon listens, on the third probe.
      holder: () => {
        holderAsked += 1;
        return holderAsked >= 3 ? 5151 : undefined;
      },
    });
    expect(line).toBeUndefined();
    expect(asked.count).toBe(3);
  });

  it("refuses the machine's shared daemon on the Docker driver, naming its pid, never the password", async () => {
    const line = await engineDaemonRefusal(POSTGRES, daemon(85_780, {}));
    expect(line).toBe(
      "stackra dev --postgres: an engine daemon (pid 85780) is already running without this Postgres, and this run would restart it; it serves every app on this machine, so leave it running: run `stackra dev` without --postgres, or use --postgres where the engine has its own HOME and no other daemon (a sandbox, another user)",
    );
    expect(line).not.toContain(SECRET);
    expect(line).not.toMatch(/stop (the|that) daemon/i);
    expect(line?.split("\n")).toHaveLength(1);
  });

  it("refuses a daemon with another password or unreadable settings", async () => {
    const other = { ...devPostgresEngineEnv(POSTGRES), ENCORE_SQLDB_PASSWORD: "other" };
    expect(await engineDaemonRefusal(POSTGRES, daemon(7, other))).toContain("(pid 7)");
    expect(await engineDaemonRefusal(POSTGRES, daemon(7, undefined))).toContain("(pid 7)");
  });

  it("waits and probes again while the socket refuses, then refuses rather than starts (H1)", async () => {
    const { asked, answers } = answering("refused");
    const waits: number[] = [];
    const line = await engineDaemonRefusal(POSTGRES, {
      ...daemon(undefined, undefined),
      answers,
      wait: async (ms) => {
        waits.push(ms);
      },
    });
    expect(asked.count).toBe(5);
    expect(waits).toEqual([400, 400, 400, 400]);
    expect(line).toBe(
      `stackra dev --postgres: the engine daemon socket ${SOCKET} is there but nothing answers on it, so a daemon may be restarting; try again in a moment (if no engine daemon runs for this user, that socket file is stale)`,
    );
  });

  it("goes on when a refusing socket turns out to be gone on a later probe", async () => {
    const { answers } = answering("refused", "no");
    expect(
      await engineDaemonRefusal(POSTGRES, { ...daemon(undefined, undefined), answers }),
    ).toBeUndefined();
  });

  it("refuses a listener whose holder cannot be found after the probes", async () => {
    const line = await engineDaemonRefusal(POSTGRES, daemon(undefined, undefined));
    expect(line).toMatch(/^stackra dev --postgres: an engine daemon answers on .* cannot be told/);
  });
});

describe("engineDaemonRefusal in the default mode (M1)", () => {
  it("refuses a daemon that holds a --postgres server, instead of restarting it on Docker", async () => {
    const line = await engineDaemonRefusal(
      undefined,
      daemon(66_940, devPostgresEngineEnv(POSTGRES)),
    );
    expect(line).toBe(
      "stackra dev: the engine daemon (pid 66940) runs with an external Postgres, and this run without it would restart it on the Docker driver for every app on this machine; it serves every app here, so leave it running: give this run the same STACKRA_DEV_POSTGRES_URL",
    );
    expect(line).not.toContain(SECRET);
    // No value read from the daemon is printed, its host included (N2).
    expect(line).not.toContain("127.0.0.1");
  });

  it("goes on with a Docker-driver daemon, no daemon, or nothing proven", async () => {
    expect(await engineDaemonRefusal(undefined, daemon(85_780, {}))).toBeUndefined();
    expect(
      await engineDaemonRefusal(undefined, { ...daemon(1, {}), answers: async () => "no" }),
    ).toBeUndefined();
    expect(await engineDaemonRefusal(undefined, daemon(undefined, undefined))).toBeUndefined();
    expect(await engineDaemonRefusal(undefined, daemon(9, undefined))).toBeUndefined();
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
  it("tells a listening socket, a missing one and a refused one apart", async () => {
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

describe(socketHolder, () => {
  it("finds the holder through /proc without lsof, and falls back to lsof when /proc names none (M5)", () => {
    const proc = mkdtempSync(join(tmpdir(), "stackra-proc-"));
    try {
      mkdirSync(join(proc, "net"));
      writeFileSync(
        join(proc, "net", "unix"),
        [
          "Num       RefCount Protocol Flags    Type St Inode Path",
          `0000000000000000: 00000002 00000000 00010000 0001 01 777 ${SOCKET}`,
          "0000000000000000: 00000003 00000000 00000000 0001 03 888",
          "",
        ].join("\n"),
      );
      for (const [pid, link] of [
        ["300", "socket:[888]"],
        ["4242", "socket:[777]"],
      ] as const) {
        mkdirSync(join(proc, pid, "fd"), { recursive: true });
        symlinkSync(link, join(proc, pid, "fd", "3"));
      }
      expect(socketHolder(SOCKET, { proc, lsof: noLsof })).toBe(4242);
      expect(socketHolder("/other.sock", { proc, lsof: noLsof })).toBeUndefined();
      expect(socketHolder("/other.sock", { proc, lsof: () => "5151\n" })).toBe(5151);
    } finally {
      rmSync(proc, { recursive: true, force: true });
    }
  });
});

describe(engineDaemonSettings, () => {
  it("reads only the four settings from a running process, a password with spaces included (L1)", async () => {
    // This test's own node, idle for 30 s: a program of this user, whose environment the system lets `ps` read.
    const child = spawn(process.execPath, ["-e", "setTimeout(() => {}, 30000)"], {
      env: {
        ENCORE_SQLDB_HOST: "127.0.0.1:55433",
        ENCORE_SQLDB_USER: "postgres",
        ENCORE_SQLDB_PASSWORD: "two words pw",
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
        ENCORE_SQLDB_PASSWORD: "two words pw",
        ENCORE_SQLDB_DATABASE: "postgres",
      });
    } finally {
      child.kill();
    }
  });
});

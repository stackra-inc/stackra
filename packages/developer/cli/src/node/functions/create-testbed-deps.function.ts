/**
 * Stackra file contract:
 * Purpose: `createTestbedDeps(cwd, io)`, the real `TestbedDeps`: processes through `runCaptured` and `runProcess` (no
 *          shell), this Mac's public IP from checkip.amazonaws.com, the claim folder `/tmp/ci-claim`, SIGINT/SIGTERM,
 *          and the Session Manager plugin: on `PATH`, else the mise-installed copy (`mise which`, then mise's install
 *          folder), whose folder then goes first on this process's `PATH` so `aws ssm start-session` finds it.
 * Boundary: the only place `stackra testbed` touches the clock, the network, process liveness and `PATH`.
 * Runtime: node
 * Governing contract: ADR 0484 (the testbed); ADR 0282 (decision 3); ADR 0260 (amendment 2026-12-09, STA-3923: the
 *                     public-IP lookup is timed).
 */
import { existsSync } from "node:fs";
import { homedir } from "node:os";
import { delimiter, dirname, join } from "node:path";

import { outboundFetch } from "@stackra/transport";

import { CLI_OUTBOUND_TIMEOUTS } from "#node/constants/cli-outbound-timeouts.constant";
import { runCaptured } from "#node/functions/run-captured.function";
import { runProcess } from "#node/functions/run-process.function";
import type { CliIo } from "#node/types/cli-io.type";
import type { TestbedDeps } from "#node/types/testbed-deps.type";

const PLUGIN = "session-manager-plugin";

/** Where mise keeps the plugin pinned in figentra/stackra's and figentra/testbed's `mise.toml`. */
const misePluginFolder = (): string =>
  join(
    process.env["MISE_DATA_DIR"] ?? join(homedir(), ".local", "share", "mise"),
    "installs",
    "aqua-aws-session-manager-plugin",
    "latest",
    "sessionmanager-bundle",
    "bin",
  );

/**
 * The real dependencies of one `stackra testbed` run.
 *
 * @param cwd - the directory started processes run in.
 * @param io - where streamed processes write.
 * @example
 * const deps = createTestbedDeps(process.cwd(), PROCESS_IO);
 */
export function createTestbedDeps(cwd: string, io: CliIo): TestbedDeps {
  return {
    exec: (command, args, options) => runCaptured(command, args, cwd, options?.timeoutMs),
    stream: (command, args) => runProcess({ command, args, cwd }, io),
    sleep: (milliseconds) =>
      new Promise((done) => {
        setTimeout(done, milliseconds);
      }),
    now: () => Date.now(),
    pid: process.pid,
    isAlive: (pid) => {
      try {
        process.kill(pid, 0);
        return true;
      } catch (error) {
        // EPERM means the process exists but is not ours.
        return (error as NodeJS.ErrnoException).code === "EPERM";
      }
    },
    publicIp: async () => {
      try {
        const response = await outboundFetch("https://checkip.amazonaws.com", {
          name: "cli.testbed_public_ip",
          timeout: CLI_OUTBOUND_TIMEOUTS.publicIpLookup,
        });
        const ip = (await response.text()).trim();
        return /^[\d.]+$/.test(ip) ? ip : undefined;
      } catch {
        return undefined;
      }
    },
    claimRoot: "/tmp/ci-claim",
    onInterrupt: (handler) => {
      const on = (): void => handler();
      process.once("SIGINT", on);
      process.once("SIGTERM", on);
      return () => {
        process.off("SIGINT", on);
        process.off("SIGTERM", on);
      };
    },
    ssmPlugin: async () => {
      const works = async (): Promise<boolean> =>
        (await runCaptured(PLUGIN, ["--version"], cwd))?.code === 0;
      if (await works()) return undefined;
      // mise installs the plugin but puts it on PATH only in an activated shell inside a repository that pins it.
      const which = await runCaptured("mise", ["which", PLUGIN], cwd);
      const found = which?.code === 0 ? which.stdout.trim().split("\n").pop() : undefined;
      for (const folder of [found === undefined ? undefined : dirname(found), misePluginFolder()]) {
        if (folder === undefined || !existsSync(join(folder, PLUGIN))) continue;
        process.env["PATH"] = [folder, process.env["PATH"] ?? ""].join(delimiter);
        if (await works()) return undefined;
      }
      return (
        "the aws CLI's Session Manager plugin is not on PATH, so no box can be reached through SSM: run " +
        "`mise install` in figentra/stackra (it pins aqua:aws/session-manager-plugin), or install the plugin, " +
        "or use --ssh-direct"
      );
    },
  };
}

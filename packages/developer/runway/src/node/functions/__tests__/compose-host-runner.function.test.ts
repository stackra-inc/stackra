/**
 * Stackra file contract:
 * Purpose: unit tests of `composeHostRunner` and `composeHostErrorOf` (STA-3273): a Compose step's `docker` call runs as
 *          one `ssh` call whose command line has this machine's build and Compose folders mapped to the host's, in the
 *          arguments and the working folder; a variable the call sets reaches the host on standard input, before the
 *          call's own input, and never on the command line; `before` sees the folders the call named first; a call
 *          that still names this machine's `.stackra` folder, runs in a folder the host does not have, or sets a value
 *          with a line break is refused before SSH runs; a failure names the call and the host with the host's
 *          standard error, and SSH's own exit code 255 says the host could not be reached.
 * Boundary: test only; a recording fake runner stands in for SSH; documentation addresses (RFC 5737).
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0173 (no secret is an argument); STA-3273.
 */
import { describe, expect, it } from "@stackra/testing";

import { RunwayUnresolvedError } from "#core/errors/runway-unresolved.error";
import { composeHostErrorOf } from "#node/functions/compose-host-error-of.function";
import { composeHostRunner } from "#node/functions/compose-host-runner.function";
import type { CommandRunner } from "#node/types/command-runner.type";

const LOCAL = "/work/acme/.stackra";
const COMPOSE = `${LOCAL}/deploy/compose/production`;
const BUILD = `${LOCAL}/build/app`;
const SSH = ["-F", "none", "-p", "22", "deploy@203.0.113.10"];

/** One call the fake SSH runner got. */
type Call = { command: string; args: readonly string[]; input: string | undefined };

/** A host runner over a recording fake, answering `answer` (or throwing it). */
function runner(answer: string | Error = "") {
  const calls: Call[] = [];
  const named: (readonly string[])[] = [];
  const run: CommandRunner = async (command, args, options) => {
    calls.push({ command, args, input: options.input });
    if (answer instanceof Error) throw answer;
    return answer;
  };
  const host = composeHostRunner({
    ssh: SSH,
    folders: [
      [COMPOSE, "/srv/stackra/acme/production/compose"],
      [BUILD, "/srv/stackra/acme/production/build"],
    ],
    local: LOCAL,
    before: async (folders) => {
      named.push(folders);
    },
    run,
  });
  return { host, calls, named };
}

describe("composeHostRunner", () => {
  it("runs the call over SSH with this machine's folders mapped to the host's", async () => {
    const { host, calls, named } = runner("app Up 5 seconds (healthy)\n");
    const output = await host(
      "docker",
      ["compose", "-f", `${COMPOSE}/compose.yaml`, "ps", "--format", "{{.Service}} {{.Status}}"],
      { cwd: COMPOSE },
    );
    expect(output).toBe("app Up 5 seconds (healthy)\n");
    expect(calls).toEqual([
      {
        command: "ssh",
        args: [
          ...SSH,
          "cd /srv/stackra/acme/production/compose && exec docker compose -f /srv/stackra/acme/production/compose/compose.yaml ps --format '{{.Service}} {{.Status}}'",
        ],
        input: "",
      },
    ]);
    expect(named).toEqual([[COMPOSE]]);
  });

  it("hands a variable to the host on standard input, never on the command line", async () => {
    const { host, calls } = runner();
    await host("docker", ["compose", "up"], {
      cwd: COMPOSE,
      env: { STACKRA_DB_MIGRATOR_PASSWORD: "test-migrator-password-3" },
      input: "more",
    });
    const line = calls[0]?.args.at(-1) ?? "";
    expect(line).not.toContain("test-migrator-password-3");
    expect(line.startsWith("IFS= read -r STACKRA_DB_MIGRATOR_PASSWORD && export")).toBe(true);
    expect(calls[0]?.input).toBe("test-migrator-password-3\nmore");
  });

  it("refuses a call SSH could not run as it is, before SSH runs", async () => {
    const { host, calls } = runner();
    await expect(host("docker", ["run", "-v", `${LOCAL}/tmp:/x`], {})).rejects.toThrow(
      RunwayUnresolvedError,
    );
    await expect(host("docker", ["info"], { cwd: "/work/acme" })).rejects.toThrow(
      "a folder on this machine",
    );
    await expect(
      host("docker", ["compose", "up"], { cwd: COMPOSE, env: { VALUE: "two\nlines" } }),
    ).rejects.toThrow("line break");
    expect(calls).toEqual([]);
  });

  it("names the call and the host on a failure, with the host's standard error", async () => {
    const failed = Object.assign(new Error("ssh -F failed"), {
      cause: Object.assign(new Error("exited with 1"), {
        code: 1,
        stderr: "no such service: app\n",
      }),
    });
    const { host } = runner(failed);
    await expect(host("docker", ["compose", "logs"], { cwd: COMPOSE })).rejects.toThrow(
      "docker compose failed on deploy@203.0.113.10: no such service: app",
    );
  });
});

describe("composeHostErrorOf", () => {
  it("says the host could not be reached when SSH exits with 255", () => {
    const error = composeHostErrorOf(
      "taking the deploy lock",
      "deploy@203.0.113.10",
      Object.assign(new Error("ssh -F failed"), {
        cause: { code: 255, stderr: "Host key verification failed." },
      }),
    );
    expect(error.message).toContain("could not reach deploy@203.0.113.10 over SSH");
    expect(error.message).toContain("Host key verification failed.");
  });

  it("falls back to the error's message when the host printed nothing", () => {
    expect(
      composeHostErrorOf("reading", "deploy@203.0.113.10", new Error("spawn ssh ENOENT")).message,
    ).toBe("reading failed on deploy@203.0.113.10: spawn ssh ENOENT");
  });
});

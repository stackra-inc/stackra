/**
 * Stackra file contract:
 * Purpose: unit tests of `SshComposeHostDriver` (STA-3856 gap G1) through a fake SSH runner that records each call's
 *          arguments and script and answers canned output: every step runs `ssh -T -o BatchMode=yes <alias> sudo -n sh
 *          -s` with the script on standard input; a value reaches the script only, never an argument; `store` sends the
 *          Compose file base64-encoded and the names one per line; `read` copies an output file out of a container and never logs it; `up` reads the exit code and both `docker compose
 *          ps` JSON shapes and calls an unhealthy or failed up unhealthy; `state` and `names` ignore what is not a
 *          revision or a name; `record` keeps only the listed revisions; a bad revision or name never reaches a script.
 * Boundary: test only; the fake runner, never a real `ssh`, never the ops box.
 * Runtime: node (vitest)
 * Governing contract: ADR 0022 (test placement); ADR 0173; STA-3856.
 */
import { describe, expect, it } from "@stackra/testing";

import { composeStackRoot } from "#core/functions/__tests__/fixtures/compose-stack-root.fixture";
import { RunwayUnresolvedError } from "#core/errors/runway-unresolved.error";
import { SshComposeHostDriver } from "#node/drivers/ssh-compose-host.driver";
import { composeStackPlanOf } from "#node/functions/compose-stack-plan-of.function";
import type { CommandRunner } from "#node/types/command-runner.type";

/** One recorded SSH call. */
type Call = { command: string; args: readonly string[]; script: string };

/** A driver whose SSH is a fake that answers `answer` and records every call. */
function fakeSsh(answer: (script: string) => string = () => "") {
  const calls: Call[] = [];
  const run: CommandRunner = async (command, args, options) => {
    const script = options.input ?? "";
    calls.push({ command, args, script });
    return answer(script);
  };
  const logged: string[] = [];
  const host = Object.assign(new SshComposeHostDriver(), {
    run,
    log: (line: string) => logged.push(line),
  });
  return { host, calls, logged };
}

const plan = composeStackPlanOf(composeStackRoot(), "zitadel", "staging");

/** A fake SSH that streams Docker progress, then the answer, as `runProgram` would. */
const progressRun: CommandRunner = async (_command, _args, options) => {
  options.onLine?.(" Container stackra-zitadel-staging-postgres-1  Healthy");
  options.onLine?.("stackra-up-exit=0");
  options.onLine?.('{"Service":"postgres","State":"running","Health":"healthy"}');
  return 'stackra-up-exit=0\n{"Service":"postgres","State":"running","Health":"healthy"}\n';
};

describe(SshComposeHostDriver, () => {
  it("runs every step through ssh in batch mode with sudo and the script on standard input", async () => {
    const { host, calls } = fakeSsh();
    await host.state(plan);
    expect(calls[0]?.command).toBe("ssh");
    expect(calls[0]?.args).toEqual([
      "-T",
      "-o",
      "BatchMode=yes",
      "ssh-ops.figentra.com",
      "sudo",
      "-n",
      "sh",
      "-s",
    ]);
    expect(calls[0]?.script).toContain("d='/opt/stackra/stackra-zitadel-staging'");
  });

  it("runs plain sh when the host takes no sudo", async () => {
    const { host, calls } = fakeSsh();
    await host.state(
      composeStackPlanOf(
        composeStackRoot(({ hosts }) => {
          (hosts["ops"] as Record<string, unknown>)["sudo"] = false;
        }),
        "zitadel",
        "staging",
      ),
    );
    expect(calls[0]?.args.slice(-2)).toEqual(["sh", "-s"]);
  });

  it("reads the live revision and history, ignoring anything that is not a revision", async () => {
    const { host } = fakeSsh(
      () =>
        "current=aaaaaaaaaaaa\nhistory=bbbbbbbbbbbb\nhistory=aaaaaaaaaaaa\nhistory=not-a-revision\n",
    );
    expect(await host.state(plan)).toEqual({
      current: "aaaaaaaaaaaa",
      history: ["bbbbbbbbbbbb", "aaaaaaaaaaaa"],
    });
  });

  it("stores the Compose file base64-encoded and the names one per line", async () => {
    const { host, calls } = fakeSsh();
    await host.store(plan);
    const script = calls[0]?.script ?? "";
    const encoded = /printf '%s' '([A-Za-z0-9+/=]+)' \| base64 -d/.exec(script)?.[1] ?? "";
    expect(Buffer.from(encoded, "base64").toString("utf8")).toBe(plan.compose);
    expect(script).toContain(`r='/opt/stackra/stackra-zitadel-staging/revisions/${plan.revision}'`);
    expect(script).toContain(
      `printf '%s\\n' ZITADEL_DB_PASSWORD ZITADEL_MASTERKEY > "$r/secrets.names"`,
    );
    expect(script).toContain('if [ ! -f "$r/compose.yaml" ]; then');
  });

  it("exports each value in the script only, quoted, and never as an argument", async () => {
    const { host, calls } = fakeSsh(
      () =>
        'stackra-up-exit=0\n{"Service":"postgres","State":"running","Health":"healthy"}\n{"Service":"zitadel","State":"running","Health":"healthy"}\n',
    );
    const result = await host.up(
      plan,
      plan.revision,
      new Map([
        ["ZITADEL_MASTERKEY", "it's-a-placeholder"],
        ["ZITADEL_DB_PASSWORD", "placeholder"],
      ]),
    );
    expect(result).toEqual({
      healthy: true,
      services: [
        { service: "postgres", state: "running", health: "healthy" },
        { service: "zitadel", state: "running", health: "healthy" },
      ],
    });
    const call = calls[0] as Call;
    expect(call.args.join(" ")).not.toContain("placeholder");
    expect(call.script).toContain(`export ZITADEL_MASTERKEY='it'\\''s-a-placeholder'`);
    expect(call.script).toContain(
      `docker compose -p 'stackra-zitadel-staging' -f 'revisions/${plan.revision}/compose.yaml' up -d --wait --wait-timeout 300 --remove-orphans`,
    );
  });

  it("calls an up unhealthy when a service is unhealthy, compose failed, or no state came back", async () => {
    const values = new Map([
      ["ZITADEL_MASTERKEY", "placeholder"],
      ["ZITADEL_DB_PASSWORD", "placeholder"],
    ]);
    const array =
      '[{"Service":"postgres","State":"running","Health":"healthy"},{"Service":"zitadel","State":"running","Health":"unhealthy"}]';
    expect(
      (await fakeSsh(() => `stackra-up-exit=1\n${array}\n`).host.up(plan, plan.revision, values))
        .healthy,
    ).toBe(false);
    expect(
      (await fakeSsh(() => `stackra-up-exit=0\n${array}\n`).host.up(plan, plan.revision, values))
        .services[1],
    ).toEqual({ service: "zitadel", state: "running", health: "unhealthy" });
    expect(
      (await fakeSsh(() => "stackra-up-exit=0\n").host.up(plan, plan.revision, values)).healthy,
    ).toBe(false);
  });

  it("passes Docker's progress lines to the log and keeps the answer out of it", async () => {
    const logged: string[] = [];
    const host = Object.assign(new SshComposeHostDriver(), {
      run: progressRun,
      log: (line: string) => logged.push(line),
    });
    await host.up(plan, plan.revision, new Map());
    expect(logged).toEqual([" Container stackra-zitadel-staging-postgres-1  Healthy"]);
  });

  it("records the live revision and history and keeps only the listed revisions", async () => {
    const { host, calls } = fakeSsh();
    await host.record(plan, "cccccccccccc", ["bbbbbbbbbbbb", "cccccccccccc"]);
    const script = calls[0]?.script ?? "";
    expect(script).toContain(`printf '%s\\n' cccccccccccc > "$d/current.tmp"`);
    expect(script).toContain(`printf '%s\\n' bbbbbbbbbbbb cccccccccccc > "$d/history.tmp"`);
    expect(script).toContain('case " cccccccccccc bbbbbbbbbbbb " in');
  });

  it("copies an output file out of the container, base64 on the wire, and never logs it", async () => {
    const token = "placeholder-token\nsecond-line";
    const { host, calls, logged } = fakeSsh(
      () => `stackra-file=${Buffer.from(token, "utf8").toString("base64")}\n`,
    );
    expect(await host.read(plan, "zitadel", "/machinekey/pat")).toBe(token);
    expect(calls[0]?.script).toContain(
      `docker compose -p 'stackra-zitadel-staging' -f 'revisions/${plan.revision}/compose.yaml' cp 'zitadel:/machinekey/pat' - 2>/dev/null | tar -xO`,
    );
    expect(logged).toEqual([]);
    expect(
      await fakeSsh(() => "stackra-file=\n").host.read(plan, "zitadel", "/machinekey/pat"),
    ).toBeNull();
    await expect(host.read(plan, "zitadel", "../pat")).rejects.toThrow(
      "is not a service and an absolute path",
    );
  });

  it("answers a stored revision's names, ignoring anything that is not a name", async () => {
    const { host } = fakeSsh(() => "ZITADEL_MASTERKEY\nnot a name\nZITADEL_DB_PASSWORD\n");
    expect(await host.names(plan, "aaaaaaaaaaaa")).toEqual([
      "ZITADEL_MASTERKEY",
      "ZITADEL_DB_PASSWORD",
    ]);
  });

  it("refuses a bad revision or name before any script runs", async () => {
    const { host, calls } = fakeSsh();
    await expect(host.names(plan, "../../etc")).rejects.toThrow(RunwayUnresolvedError);
    await expect(host.up(plan, plan.revision, new Map([["X; rm -rf /", "v"]]))).rejects.toThrow(
      "is not a vault name",
    );
    await expect(host.record(plan, plan.revision, ["$(reboot)"])).rejects.toThrow(
      "is not a revision",
    );
    expect(calls).toEqual([]);
  });
});

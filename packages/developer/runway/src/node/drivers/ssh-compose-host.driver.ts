/**
 * Stackra file contract:
 * Purpose: `SshComposeHostDriver`, the `ssh` driver of the `ComposeHost` port (STA-3856 gap G1): runs each step on the
 *          stack's host as one POSIX shell script sent on the standard input of `ssh -T -o BatchMode=yes <alias>
 *          [sudo -n] sh -s`. The host keeps, under `<dir>/<project>/`:
 *          - `revisions/<revision>/compose.yaml`, the Compose file (names only), and `revisions/<revision>/secrets.names`,
 *            the vault names it reads, one per line;
 *          - `current`, the live revision, and `history`, the good revisions oldest first.
 *          `up` exports each value in the remote shell, then runs `docker compose -p <project> -f <revision file> up -d
 *          --wait --wait-timeout <n> --remove-orphans` and `docker compose ps --all --format json`, and answers the exit
 *          code and the states. `record` writes `current` and `history` (each through a temporary file and a rename)
 *          and removes every stored revision no longer listed. `read` copies an output file out of a running container
 *          (`docker compose cp`), base64 on the wire, and answers it to the caller only.
 * Boundary: a value exists only in the script on ssh's standard input and in the remote shell's memory, from where
 *           `docker compose` hands it to the containers: never in an argument, a file Runway writes, a log line or an
 *           error (`up` streams only Docker's own progress lines, which print names). The SSH login is the deploying
 *           machine's own (`~/.ssh/config` resolves the alias, through Cloudflare Access on the ops host); `BatchMode`
 *           makes a missing key fail instead of prompting, and `sudo -n` fails instead of asking for a password.
 *           Revisions and vault names are checked against their patterns before they reach a script, and every other
 *           value in a script is single-quoted. The runner is replaceable: tests use a fake SSH that records the
 *           arguments and the script and answers canned output; nothing here ever reaches a real host in a test.
 * Runtime: node
 * Governing contract: ADR 0173; ADR 0352 (decision 3); ADR 0294 R3 and ADR 0305 rule 3 (the `Driver(Port)` base);
 *                     STA-3856.
 */
import { Driver } from "@stackra/container";

import { RunwayUnresolvedError } from "#core/errors/runway-unresolved.error";
import { ComposeHost } from "#core/ports/compose-host.port";
import type { ComposeHostState } from "#core/types/compose-host-state.type";
import type { ComposeServiceState } from "#core/types/compose-service-state.type";
import type { ComposeStackPlan } from "#core/types/compose-stack-plan.type";
import type { ComposeUpResult } from "#core/types/compose-up-result.type";
import { runProgram } from "#node/functions/run-program.function";
import type { CommandRunner } from "#node/types/command-runner.type";

/** A revision: 12 lower-case hex digits. */
const REVISION = /^[\da-f]{12}$/;

/** A vault name, which is also a safe shell variable name. */
const NAME = /^[A-Z][A-Z0-9_]*$/;

/** A Compose service name. */
const SERVICE = /^[a-z][a-z0-9-]*$/;

/** An absolute file path inside a container. */
const FILE = /^\/[A-Za-z0-9._/-]+$/;

/** The line the up script prints with `docker compose up`'s exit code. */
const EXIT_LINE = /^stackra-up-exit=(\d+)$/;

/** Single-quotes `text` for a POSIX shell. */
const quote = (text: string): string => `'${text.replaceAll("'", `'\\''`)}'`;

/**
 * A Compose host reached over SSH.
 *
 * @example
 * const host = new SshComposeHostDriver();
 * await host.state(plan); // { current: "3f9c0a1b2c4d", history: ["…", "3f9c0a1b2c4d"] }
 */
export class SshComposeHostDriver extends Driver(ComposeHost) {
  /** The command runner `ssh` goes through, `runProgram`; a test passes a fake SSH. */
  run: CommandRunner = runProgram;

  /** Where Docker's progress lines go during an up; the command passes its output. */
  log: (line: string) => void = () => undefined;

  /** Reads `current` and `history` from the stack's folder; both are absent before the first good apply. */
  override async state(plan: ComposeStackPlan): Promise<ComposeHostState> {
    const out = await this.ssh(
      plan,
      [
        "set -eu",
        `d=${quote(plan.folder)}`,
        `if [ -f "$d/current" ]; then printf 'current=%s\\n' "$(cat "$d/current")"; fi`,
        `if [ -f "$d/history" ]; then while IFS= read -r line; do printf 'history=%s\\n' "$line"; done < "$d/history"; fi`,
      ].join("\n"),
    );
    let current: string | null = null;
    const history: string[] = [];
    for (const line of out.split("\n")) {
      const [key, value = ""] = line.split("=", 2) as [string, string?];
      // Anything that is not a revision (a hand edit) is ignored rather than trusted.
      if (!REVISION.test(value)) continue;
      if (key === "current") current = value;
      if (key === "history") history.push(value);
    }
    return { current, history };
  }

  /** Writes the revision's Compose file (base64 on the wire, renamed into place) and its names, unless stored. */
  override async store(plan: ComposeStackPlan): Promise<void> {
    this.check(plan.revision, plan.secrets);
    const encoded = Buffer.from(plan.compose, "utf8").toString("base64");
    await this.ssh(
      plan,
      [
        "set -eu",
        "umask 027",
        `r=${quote(`${plan.folder}/revisions/${plan.revision}`)}`,
        'mkdir -p "$r"',
        'if [ ! -f "$r/compose.yaml" ]; then',
        `  printf '%s' ${quote(encoded)} | base64 -d > "$r/compose.yaml.tmp"`,
        '  mv "$r/compose.yaml.tmp" "$r/compose.yaml"',
        "fi",
        plan.secrets.length === 0
          ? ': > "$r/secrets.names"'
          : `printf '%s\\n' ${plan.secrets.join(" ")} > "$r/secrets.names"`,
      ].join("\n"),
    );
  }

  /** Runs the stored revision with the values in the remote shell's environment, and answers each service's state. */
  override async up(
    plan: ComposeStackPlan,
    revision: string,
    values: ReadonlyMap<string, string>,
  ): Promise<ComposeUpResult> {
    this.check(revision, [...values.keys()]);
    const file = `revisions/${revision}/compose.yaml`;
    const compose = `docker compose -p ${quote(plan.project)} -f ${quote(file)}`;
    const script = [
      "set -u",
      // The values live in this shell only; `docker compose` interpolates them into the containers' environment.
      ...[...values].map(([name, value]) => `export ${name}=${quote(value)}`),
      `cd ${quote(plan.folder)} || exit 1`,
      `[ -f ${quote(file)} ] || { echo ${quote(`revision ${revision} is not stored on this host`)} >&2; exit 1; }`,
      `${compose} up -d --wait --wait-timeout ${plan.healthTimeoutSeconds} --remove-orphans 1>&2`,
      'printf "stackra-up-exit=%s\\n" "$?"',
      `${compose} ps --all --format json 2>/dev/null || true`,
      "exit 0",
    ].join("\n");
    const out = await this.ssh(plan, script, (line) => {
      // Docker prints progress (names and states) on standard error; the script's own answer is on standard output.
      if (!EXIT_LINE.test(line) && !line.startsWith("{") && !line.startsWith("[")) this.log(line);
    });
    const lines = out.split("\n").filter((line) => line.trim() !== "");
    const exit = lines.map((line) => EXIT_LINE.exec(line)?.[1]).find((code) => code !== undefined);
    const services = servicesOf(lines.filter((line) => !EXIT_LINE.test(line)));
    const healthy =
      exit === "0" &&
      services.length > 0 &&
      services.every(
        ({ state, health }) => state === "running" && (health === "" || health === "healthy"),
      );
    return { healthy, services };
  }

  /** Writes `current` and `history`, then removes every stored revision neither names. */
  override async record(
    plan: ComposeStackPlan,
    revision: string,
    history: readonly string[],
  ): Promise<void> {
    this.check(revision, []);
    for (const entry of history) this.check(entry, []);
    const kept = [...new Set([revision, ...history])].join(" ");
    await this.ssh(
      plan,
      [
        "set -eu",
        `d=${quote(plan.folder)}`,
        `printf '%s\\n' ${revision} > "$d/current.tmp"`,
        'mv "$d/current.tmp" "$d/current"',
        history.length === 0
          ? ': > "$d/history.tmp"'
          : `printf '%s\\n' ${history.join(" ")} > "$d/history.tmp"`,
        'mv "$d/history.tmp" "$d/history"',
        'for r in "$d"/revisions/*/; do',
        '  [ -d "$r" ] || continue',
        '  n=$(basename "$r")',
        `  case " ${kept} " in *" $n "*) ;; *) rm -rf -- "$d/revisions/$n" ;; esac`,
        "done",
      ].join("\n"),
    );
  }

  /**
   * Copies `file` out of the running `service` container of the plan's revision (`docker compose cp … -`, unpacked
   * with `tar -xO`, base64 on the wire so any byte survives), or `null` when there is no such file.
   *
   * @throws RunwayUnresolvedError when the service or file name is not a plain name and absolute path.
   */
  override async read(
    plan: ComposeStackPlan,
    service: string,
    file: string,
  ): Promise<string | null> {
    this.check(plan.revision, []);
    if (!SERVICE.test(service) || !FILE.test(file))
      throw new RunwayUnresolvedError(
        `compose host: ${service}:${file} is not a service and an absolute path`,
      );
    const compose = `docker compose -p ${quote(plan.project)} -f ${quote(`revisions/${plan.revision}/compose.yaml`)}`;
    // No `onLine`: the answer is a secret, so it is never streamed to a log.
    const out = await this.ssh(
      plan,
      [
        "set -u",
        `cd ${quote(plan.folder)} || exit 1`,
        `v=$(${compose} cp ${quote(`${service}:${file}`)} - 2>/dev/null | tar -xO 2>/dev/null | base64 | tr -d '\\n')`,
        'printf "stackra-file=%s\\n" "$v"',
      ].join("\n"),
    );
    const encoded = /^stackra-file=(\S*)$/m.exec(out)?.[1] ?? "";
    return encoded === "" ? null : Buffer.from(encoded, "base64").toString("utf8");
  }

  /** The vault names stored with `revision`. */
  override async names(plan: ComposeStackPlan, revision: string): Promise<readonly string[]> {
    this.check(revision, []);
    const file = `${plan.folder}/revisions/${revision}/secrets.names`;
    const out = await this.ssh(
      plan,
      [
        "set -eu",
        `f=${quote(file)}`,
        `[ -f "$f" ] || { echo ${quote(`revision ${revision} is not stored on this host`)} >&2; exit 1; }`,
        'cat "$f"',
      ].join("\n"),
    );
    return out
      .split("\n")
      .map((line) => line.trim())
      .filter((line) => NAME.test(line));
  }

  /** Sends `script` to the host's shell on ssh's standard input. */
  private ssh(
    plan: ComposeStackPlan,
    script: string,
    onLine?: (line: string) => void,
  ): Promise<string> {
    const shell = plan.host.sudo ? ["sudo", "-n", "sh", "-s"] : ["sh", "-s"];
    return this.run("ssh", ["-T", "-o", "BatchMode=yes", plan.host.ssh, ...shell], {
      input: `${script}\n`,
      ...(onLine === undefined ? {} : { onLine }),
    });
  }

  /**
   * Refuses a revision or a name that does not match its pattern before it reaches a script.
   *
   * @throws RunwayUnresolvedError naming the bad revision or name (names are not secrets).
   */
  private check(revision: string, names: readonly string[]): void {
    if (!REVISION.test(revision))
      throw new RunwayUnresolvedError(`compose host: ${revision} is not a revision`);
    const bad = names.filter((name) => !NAME.test(name));
    if (bad.length > 0)
      throw new RunwayUnresolvedError(`compose host: ${bad.join(", ")} is not a vault name`);
  }
}

/**
 * Each service's state from `docker compose ps --format json`: one object per line (Compose 2.21 and later) or one
 * array (earlier).
 */
function servicesOf(lines: readonly string[]): ComposeServiceState[] {
  const rows: unknown[] = [];
  for (const line of lines) {
    try {
      const value: unknown = JSON.parse(line);
      if (Array.isArray(value)) rows.push(...(value as unknown[]));
      else rows.push(value);
    } catch {
      // Not JSON: a line Docker printed on standard output; it carries no state.
    }
  }
  return rows.flatMap((row): ComposeServiceState[] => {
    if (typeof row !== "object" || row === null) return [];
    const { Service, State, Health } = row as {
      Service?: unknown;
      State?: unknown;
      Health?: unknown;
    };
    if (typeof Service !== "string") return [];
    return [
      {
        service: Service,
        state: typeof State === "string" ? State : "unknown",
        health: typeof Health === "string" ? Health : "",
      },
    ];
  });
}

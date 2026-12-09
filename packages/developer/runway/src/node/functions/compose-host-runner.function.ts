/**
 * Stackra file contract:
 * Purpose: `composeHostRunner(options)`, the `CommandRunner` a Compose deploy's steps run through when the environment
 *          lives on a host reached over SSH (STA-3273): the build, the smoke and the up run unchanged, and each of
 *          their `docker` and `sh` calls runs on the host instead of here. For each call it:
 *          - maps this machine's build and Compose folders to the host's in every argument and the working folder
 *            (`mapComposeHostPaths`), and refuses a call that would still name a path under this machine's `.stackra/`
 *            or run in a folder the host does not have;
 *          - hands each variable the call sets (the migration role's password of an `up`) to the host on standard input,
 *            one line each, where the host's shell reads and exports it (`remoteCommandOf`), so no value is ever an
 *            argument here or on the host;
 *          - lets the caller act first on the folders the call names (`before`: the connection sends the Compose folder
 *            when it changed), then runs `ssh <options> <command line>` through the given runner, its lines streamed.
 * Boundary: runs nothing itself but SSH, through `options.run`. A failure is rethrown naming the call and the host
 *           (`composeHostErrorOf`), with the host's standard error, never the standard input.
 * Runtime: node
 * Governing contract: ADR 0352 (decision 3: the provider's steps run unchanged); ADR 0173 (no secret is an argument);
 *                     STA-3273.
 */
import { RunwayUnresolvedError } from "#core/errors/runway-unresolved.error";
import { mapComposeHostPaths } from "#core/functions/map-compose-host-paths.function";
import { remoteCommandOf } from "#core/functions/remote-command-of.function";
import { composeHostErrorOf } from "#node/functions/compose-host-error-of.function";
import type { CommandRunner } from "#node/types/command-runner.type";

/** A value the host's shell can read from one line of standard input. */
const ONE_LINE = /^[^\n\r\0]*$/;

/**
 * The runner of a Compose host.
 *
 * @param options - the SSH options and destination (`composeSshArgumentsOf`, destination last), the `[local, host]`
 *                  folder pairs, this machine's `.stackra` folder (no mapped call may still name it), what to do first
 *                  with the folders a call names, and the runner SSH goes through (`runProgram`).
 * @example
 * const run = composeHostRunner({ ssh, folders: [[deployDir, "/srv/stackra/acme/production/compose"]], local: "/work/acme/.stackra", run: runProgram });
 * await run("docker", ["compose", "-f", `${deployDir}/compose.yaml`, "ps"], { cwd: deployDir });
 * // ssh … deploy@203.0.113.10 'cd /srv/stackra/acme/production/compose && exec docker compose -f /srv/…/compose.yaml ps'
 */
export function composeHostRunner(options: {
  readonly ssh: readonly string[];
  readonly folders: readonly (readonly [local: string, host: string])[];
  readonly local: string;
  readonly before?: (named: readonly string[]) => Promise<void>;
  readonly run: CommandRunner;
}): CommandRunner {
  const destination = options.ssh.at(-1) ?? "the host";
  return async (command, args, runOptions) => {
    const named = new Set<string>();
    /** `value` on the host; refuses one that would still name this machine's `.stackra` folder. */
    const onHost = (value: string): string => {
      const mapped = mapComposeHostPaths(value, options.folders);
      for (const folder of mapped.named) named.add(folder);
      if (mapped.text.includes(options.local))
        throw new RunwayUnresolvedError(
          `${command} ${args[0] ?? ""} names ${value}, a path on this machine that ${destination} does not have`,
        );
      return mapped.text;
    };
    const mappedArgs = args.map((value) => onHost(value));
    let cwd: string | undefined;
    if (runOptions.cwd !== undefined) {
      const mapped = mapComposeHostPaths(runOptions.cwd, options.folders);
      // Only a folder the host has: the build or the Compose folder, or one inside them.
      if (mapped.named.length === 0 || mapped.text.includes(options.local))
        throw new RunwayUnresolvedError(
          `${command} ${args[0] ?? ""} would run in ${runOptions.cwd}, a folder on this machine that ${destination} does not have`,
        );
      for (const folder of mapped.named) named.add(folder);
      cwd = mapped.text;
    }
    const variables = Object.entries(runOptions.env ?? {});
    for (const [name, value] of variables)
      if (!ONE_LINE.test(value))
        throw new RunwayUnresolvedError(
          `${name} holds a line break, which the host's shell cannot read from one line`,
        );
    await options.before?.([...named]);
    // The variables first, one line each in the order the command line reads them, then the call's own input.
    const input = `${variables.map(([, value]) => `${value}\n`).join("")}${runOptions.input ?? ""}`;
    const line = remoteCommandOf(command, mappedArgs, {
      cwd,
      variables: variables.map(([name]) => name),
    });
    try {
      return await options.run("ssh", [...options.ssh, line], {
        input,
        ...(runOptions.onLine === undefined ? {} : { onLine: runOptions.onLine }),
      });
    } catch (error) {
      throw composeHostErrorOf(`${command} ${args[0] ?? ""}`.trim(), destination, error);
    }
  };
}

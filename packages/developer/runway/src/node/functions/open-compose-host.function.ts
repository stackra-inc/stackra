/**
 * Stackra file contract:
 * Purpose: `openComposeHost(host, local, options)`, one environment's Compose host as a deploy reaches it over SSH
 *          (STA-3273), for `ComposeProviderDriver` and `stackra runway compose secrets`. It writes the runway's pinned
 *          host key to a new known-hosts file (mode 0600, in its own temporary folder) and answers the connection:
 *          - `run`, the runner the Compose steps go through on the host (`composeHostRunner`), which sends this
 *            machine's Compose folder first whenever a call names it and its files changed since the last send;
 *          - `lock` and `unlock`, the environment's deploy lock on the host (a folder made with `mkdir`, so two deploys
 *            from two machines never interleave), refused when the owner's folder is missing or not writable;
 *          - `pullRecords` and `readDeploys`, the host's records read back in one call (`state.json`, `deploys.jsonl`,
 *            `image.json`, `pin.json`, `compose.yaml`, and the build facts when asked), so a new runner acts on what
 *            the host ran;
 *          - `pushBuild` and `pushCompose`, the build folder (its `node_modules` left out) and the Compose folder's
 *            mirrored files sent as a tar over SSH's standard input (`pipePrograms`), nothing staged on disk;
 *          - `user`, the SSH user's `<uid>:<gid>`, which the install container runs as on the host;
 *          - `checkSecrets` and `writeSecrets`, the host's secrets file checked by its mode and names, or written from
 *            standard input (created 0600 and renamed over the old one);
 *          - `tunnel`, the published ports forwarded to this machine for verify (`openSshTunnel`);
 *          - `close`, which removes the known-hosts folder.
 * Boundary: every call is `ssh` with `composeSshArgumentsOf`'s options, through the given runner and pipe. It never
 *           creates the host's base folder, a user or a key: the owner runs the host (ADR 0352 decision 3; plan step in
 *           the runway compose docs). No secret value is an argument, a log line or a file here.
 * Runtime: node
 * Governing contract: ADR 0352 (decision 3); ADR 0173 (no secret is an argument); ADR 0159 (records go forward);
 *                     STA-3273.
 */
import { createHash } from "node:crypto";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

import { COMPOSE_DEPLOY } from "#core/constants/compose-deploy.constant";
import { COMPOSE_HOST_SCRIPTS } from "#core/constants/compose-host-scripts.constant";
import { COMPOSE_SSH } from "#core/constants/compose-ssh.constant";
import { RunwayUnresolvedError } from "#core/errors/runway-unresolved.error";
import { composeHostAliasOf } from "#core/functions/compose-host-alias-of.function";
import { composeHostFoldersOf } from "#core/functions/compose-host-folders-of.function";
import { composeSecretNamesOf } from "#core/functions/compose-secret-names-of.function";
import { composeSshArgumentsOf } from "#core/functions/compose-ssh-arguments-of.function";
import { remoteCommandOf } from "#core/functions/remote-command-of.function";
import type { ComposeHost } from "#core/types/compose-host.type";
import { composeHostErrorOf } from "#node/functions/compose-host-error-of.function";
import { composeHostRunner } from "#node/functions/compose-host-runner.function";
import { openSshTunnel } from "#node/functions/open-ssh-tunnel.function";
import { pipePrograms } from "#node/functions/pipe-programs.function";
import { runProgram } from "#node/functions/run-program.function";
import type { CommandRunner } from "#node/types/command-runner.type";
import type { ComposeHostConnection } from "#node/types/compose-host-connection.type";

/** What the install leaves in the build folder: never sent, the host installs its own. */
const INSTALL = "node_modules";

/** Owner read and write only. */
const OWNER_ONLY = 0o600;

/** Keeps macOS's tar from adding its `._` resource files to an archive (GNU tar ignores it). */
const TAR_ENV = Object.freeze({ COPYFILE_DISABLE: "1" });

/**
 * The files of one `read`, in order: each file's text, or undefined when the host has none. Anything the login shell
 * printed before the first separator is dropped.
 *
 * @throws RunwayUnresolvedError when the host answered another number of files.
 */
function filesOf(output: string, count: number, destination: string): (string | undefined)[] {
  const parts = output.split(COMPOSE_SSH.separator).slice(1);
  if (parts.length !== count || parts.some((part) => !part.startsWith("y") && part !== "n"))
    throw new RunwayUnresolvedError(
      `${destination} answered ${parts.length} of the ${count} files read; check that the SSH user's login shell prints nothing`,
    );
  return parts.map((part) => (part.startsWith("y") ? part.slice(1) : undefined));
}

/** The trimmed lines of a script's output. */
const linesOf = (output: string): string[] => output.split("\n").map((line) => line.trim());

/**
 * Opens the connection; nothing reaches the host until a member is called.
 *
 * @param host - the environment's host (`composeHostOf`).
 * @param local - the repository root and the project, whose `.stackra` folders map to the host's.
 * @param options - the runner SSH goes through (`runProgram`), the pipe and the tunnel (a test replaces them), and
 *                  where progress lines go.
 * @throws RunwayUnresolvedError when the project cannot name a folder or the known-hosts path has a space.
 * @example
 * const connection = openComposeHost(host, { root: "/work/acme", project: "acme" }, { log: console.log });
 * try {
 *   await connection.lock(`${sha} at ${new Date().toISOString()}`);
 *   await connection.pullRecords();
 * } finally {
 *   connection.close();
 * }
 */
export function openComposeHost(
  host: ComposeHost,
  local: { readonly root: string; readonly project: string },
  options: {
    readonly run?: CommandRunner;
    readonly pipe?: typeof pipePrograms;
    readonly tunnel?: typeof openSshTunnel;
    readonly log?: (line: string) => void;
  } = {},
): ComposeHostConnection {
  const run = options.run ?? runProgram;
  const pipe = options.pipe ?? pipePrograms;
  const tunnel = options.tunnel ?? openSshTunnel;
  const log = options.log ?? (() => undefined);
  const folders = composeHostFoldersOf(host, local.project);
  const localCompose = join(local.root, COMPOSE_DEPLOY.folder, host.environment);
  const localBuild = join(local.root, COMPOSE_DEPLOY.buildFolder, COMPOSE_DEPLOY.group);
  const keys = mkdtempSync(join(tmpdir(), "stackra-ssh-"));
  const ssh = ((): string[] => {
    try {
      const knownHosts = join(keys, "known_hosts");
      // The one key this deploy trusts for the host, under the environment's alias (`HostKeyAlias`).
      writeFileSync(knownHosts, `${composeHostAliasOf(host)} ${host.hostKey}\n`, {
        mode: OWNER_ONLY,
      });
      return composeSshArgumentsOf(host, knownHosts);
    } catch (error) {
      rmSync(keys, { recursive: true, force: true });
      throw error;
    }
  })();
  const destination = `${host.user}@${host.address}`;

  /** Runs `script` on the host with `args` as its positional arguments and `input` on its standard input. */
  const remote = async (
    what: string,
    script: string,
    args: readonly string[],
    input = "",
  ): Promise<string> => {
    try {
      return await run("ssh", [...ssh, remoteCommandOf("sh", ["-c", script, "sh", ...args])], {
        input,
      });
    } catch (error) {
      throw composeHostErrorOf(what, destination, error);
    }
  };

  /** The mirrored names this machine's Compose folder holds now. */
  const present = (): string[] =>
    COMPOSE_SSH.mirrored.filter((name) => existsSync(join(localCompose, name)));

  /** A hash of the mirrored files' names and bytes, or undefined when there are none. */
  const fingerprint = (): string | undefined => {
    const names = present();
    if (names.length === 0) return undefined;
    const hash = createHash("sha256");
    const add = (relative: string): void => {
      const path = join(localCompose, relative);
      if (statSync(path).isDirectory()) {
        for (const child of readdirSync(path).toSorted()) add(`${relative}/${child}`);
        return;
      }
      hash.update(relative).update("\0").update(readFileSync(path)).update("\0");
    };
    for (const name of names) add(name);
    return hash.digest("hex");
  };
  /** The fingerprint of the Compose folder the host last received from this connection. */
  let sent: string | undefined;

  const connection: ComposeHostConnection = {
    destination,
    folders,
    run: composeHostRunner({
      ssh,
      folders: [
        [localCompose, folders.compose],
        [localBuild, folders.build],
      ],
      local: dirname(join(local.root, COMPOSE_DEPLOY.buildFolder)),
      // A call that reads the Compose folder (its file, a Dockerfile, the runtime config) gets the latest copy first.
      before: async (named) => {
        if (named.includes(localCompose) && fingerprint() !== sent) await connection.pushCompose();
      },
      run,
    }),

    async lock(holder) {
      const lines = linesOf(
        await remote("taking the deploy lock", COMPOSE_HOST_SCRIPTS.guard, [
          folders.base,
          folders.environment,
          folders.lock,
          folders.holder,
          holder,
        ]),
      );
      if (lines.includes("nobase"))
        throw new RunwayUnresolvedError(
          `${destination} has no folder ${folders.base} that ${host.user} can write: the host's owner makes it and gives it to ${host.user} (see the plan step in the runway compose docs); a deploy never makes it`,
        );
      if (lines.includes("taken")) return;
      const held = lines.find((line) => line.startsWith("held "))?.slice(5) ?? "an unknown deploy";
      throw new RunwayUnresolvedError(
        `another deploy of ${host.environment} holds ${destination}:${folders.lock} (${held}): wait for it to end, or remove that folder if its deploy is gone`,
      );
    },

    async unlock() {
      await remote("releasing the deploy lock", COMPOSE_HOST_SCRIPTS.unlock, [folders.lock]);
    },

    async pullRecords(pull = {}) {
      const files: (readonly [local: string, host: string, record: boolean])[] = [
        ...COMPOSE_SSH.records.map(
          (name) => [join(localCompose, name), `${folders.compose}/${name}`, true] as const,
        ),
        ...(pull.facts === true
          ? [
              [
                join(localBuild, COMPOSE_DEPLOY.buildFactsFile),
                `${folders.build}/${COMPOSE_DEPLOY.buildFactsFile}`,
                false,
              ] as const,
            ]
          : []),
      ];
      const texts = filesOf(
        await remote(
          "reading the deploy records",
          COMPOSE_HOST_SCRIPTS.read,
          files.map(([, path]) => path),
        ),
        files.length,
        destination,
      );
      for (const [index, [path, , record]] of files.entries()) {
        const text = texts[index];
        if (text === undefined) {
          // A record the host lacks goes here too; a missing facts file is left for the context's own refusal.
          if (record) rmSync(path, { force: true });
          continue;
        }
        mkdirSync(dirname(path), { recursive: true });
        writeFileSync(path, text);
      }
      log(`read ${host.environment}'s deploy records from ${destination}:${folders.compose}`);
    },

    async readDeploys() {
      const [text] = filesOf(
        await remote("reading the deploy records", COMPOSE_HOST_SCRIPTS.read, [
          `${folders.compose}/${COMPOSE_DEPLOY.deploysFile}`,
        ]),
        1,
        destination,
      );
      return text;
    },

    async pushBuild() {
      const entries = existsSync(localBuild)
        ? readdirSync(localBuild)
            .filter((name) => name !== INSTALL)
            .toSorted()
        : [];
      if (entries.length === 0)
        throw new RunwayUnresolvedError(
          `${COMPOSE_DEPLOY.buildFolder}/${COMPOSE_DEPLOY.group} is empty or missing: export it first (\`stackra runway compose export --env ${host.environment}\`)`,
        );
      log(
        `sending ${COMPOSE_DEPLOY.buildFolder}/${COMPOSE_DEPLOY.group} to ${destination}:${folders.build}`,
      );
      try {
        await pipe(
          {
            command: "tar",
            // `./` keeps a name that starts with `-` from reading as an option.
            args: ["-cf", "-", "-C", localBuild, ...entries.map((name) => `./${name}`)],
            env: TAR_ENV,
          },
          {
            command: "ssh",
            args: [
              ...ssh,
              remoteCommandOf("sh", ["-c", COMPOSE_HOST_SCRIPTS.replace, "sh", folders.build]),
            ],
          },
        );
      } catch (error) {
        throw composeHostErrorOf("sending the build folder", destination, error);
      }
    },

    async pushCompose() {
      const names = present();
      // Nothing written here yet: the host keeps what it has.
      if (names.length === 0) return;
      const print = fingerprint();
      try {
        await pipe(
          {
            command: "tar",
            args: ["-cf", "-", "-C", localCompose, ...names.map((name) => `./${name}`)],
            env: TAR_ENV,
          },
          {
            command: "ssh",
            args: [
              ...ssh,
              remoteCommandOf("sh", [
                "-c",
                COMPOSE_HOST_SCRIPTS.mirror,
                "sh",
                folders.compose,
                ...COMPOSE_SSH.mirrored,
              ]),
            ],
          },
        );
      } catch (error) {
        throw composeHostErrorOf("sending the Compose folder", destination, error);
      }
      sent = print;
    },

    async user() {
      const ids = linesOf(
        await remote("reading the SSH user's ids", COMPOSE_HOST_SCRIPTS.identity, []),
      ).findLast((line) => /^\d+:\d+$/.test(line));
      if (ids === undefined)
        throw new RunwayUnresolvedError(`${destination} printed no user and group ids`);
      return ids;
    },

    async checkSecrets(context) {
      const file = `${destination}:${folders.compose}/${COMPOSE_DEPLOY.secretsFile}`;
      const lines = linesOf(
        await remote("checking the secrets file", COMPOSE_HOST_SCRIPTS.secrets, [
          `${folders.compose}/${COMPOSE_DEPLOY.secretsFile}`,
        ]),
      );
      if (lines.includes("missing"))
        throw new RunwayUnresolvedError(
          `${file} does not exist yet: write it with \`stackra runway compose secrets --env ${context.environment}\`, which writes to the host the runway names`,
        );
      if (lines.includes("unreadable"))
        throw new RunwayUnresolvedError(
          `${file} cannot be read by ${host.user}: make ${host.user} its owner, or write it again`,
        );
      const mode = lines.find((line) => line.startsWith("mode "))?.slice(5) ?? "";
      if (!/^[0-7]{3,4}$/.test(mode))
        throw new RunwayUnresolvedError(
          `${destination} gave no mode for ${file}; the host needs GNU or BusyBox stat`,
        );
      if ((Number.parseInt(mode, 8) & 0o077) !== 0)
        throw new RunwayUnresolvedError(
          `${file} can be read by other users (mode ${mode}): run \`chmod 600\` on it, or write it again`,
        );
      const names = new Set(
        lines.filter((line) => line.startsWith("name ")).map((line) => line.slice(5)),
      );
      const missing = composeSecretNamesOf(context.facts, context.memberSecrets).filter(
        (name) => !names.has(name),
      );
      if (missing.length > 0)
        throw new RunwayUnresolvedError(
          `${file} has no value for ${missing.join(", ")}: write it again with \`stackra runway compose secrets --env ${context.environment}\``,
        );
      return join(context.deployDir, COMPOSE_DEPLOY.secretsFile);
    },

    async writeSecrets(content) {
      await remote(
        "writing the secrets file",
        COMPOSE_HOST_SCRIPTS.write,
        [folders.compose, COMPOSE_DEPLOY.secretsFile],
        content,
      );
    },

    tunnel(ports) {
      return tunnel(ssh, ports);
    },

    close() {
      rmSync(keys, { recursive: true, force: true });
    },
  };
  return connection;
}

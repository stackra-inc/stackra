/**
 * Stackra file contract:
 * Purpose: `ComposeHostConnection`, one environment's Compose host as a deploy reaches it over SSH (STA-3273), as
 *          `openComposeHost` answers it: the runner the Compose steps' `docker` and `sh` go through (on the host, with
 *          this machine's folders mapped to the host's), and the deploy's other moves: the lock, the records read back,
 *          the build folder and the Compose folder sent, the SSH user's ids, the secrets file checked or written, a
 *          tunnel to the published ports, and `close`, which removes the pinned known-hosts file.
 * Boundary: type only. No member returns or logs a secret value: the secrets check answers names, and the secrets file
 *           goes to the host on SSH's standard input only.
 * Runtime: node
 * Governing contract: ADR 0352 (decision 3); ADR 0173; STA-3273.
 */
import type { ComposeHostFolders } from "#core/types/compose-host-folders.type";
import type { CommandRunner } from "#node/types/command-runner.type";
import type { ComposeContext } from "#node/types/compose-context.type";
import type { SshTunnel } from "#node/types/ssh-tunnel.type";

/** An environment's Compose host over SSH. */
export type ComposeHostConnection = {
  /** `<user>@<address>`, for messages. */
  readonly destination: string;
  /** The environment's folders on the host. */
  readonly folders: ComposeHostFolders;
  /**
   * Runs a Compose step's command (`docker`, `sh`) on the host: this machine's build and Compose folders are mapped to
   * the host's, a variable is read from standard input (never an argument), and the Compose folder is sent first when
   * the command names it and it changed.
   */
  readonly run: CommandRunner;
  /**
   * Takes the environment's deploy lock on the host.
   *
   * @throws RunwayUnresolvedError when the host has no writable project folder, or another deploy holds the lock.
   */
  readonly lock: (holder: string) => Promise<void>;
  /** Releases the lock. */
  readonly unlock: () => Promise<void>;
  /**
   * Reads the host's records into this machine's Compose folder (a record the host lacks is removed here), and the
   * build facts into the build folder when `facts` is true.
   */
  readonly pullRecords: (options?: { readonly facts?: boolean }) => Promise<void>;
  /** The host's `deploys.jsonl`, or undefined when it has none. */
  readonly readDeploys: () => Promise<string | undefined>;
  /** Replaces the host's build folder with this machine's (its `node_modules` left out). */
  readonly pushBuild: () => Promise<void>;
  /** Mirrors this machine's Compose folder to the host's (every file Runway writes there; never the secrets file). */
  readonly pushCompose: () => Promise<void>;
  /** The SSH user's `<uid>:<gid>` on the host. */
  readonly user: () => Promise<string>;
  /**
   * Checks the host's secrets file: present, readable, mode 0600 and holding every name.
   *
   * @returns this machine's path of the file, which `run` maps to the host's.
   * @throws RunwayUnresolvedError naming what is wrong (never a value).
   */
  readonly checkSecrets: (context: ComposeContext) => Promise<string>;
  /** Writes the secrets file on the host from `content`, created 0600 and renamed over the old one. */
  readonly writeSecrets: (content: string) => Promise<void>;
  /** Forwards each of `ports` on the host's loopback to a free port on this machine's. */
  readonly tunnel: (ports: readonly number[]) => Promise<SshTunnel>;
  /** Removes the known-hosts file; the connection is done. */
  readonly close: () => void;
};

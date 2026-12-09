/**
 * Stackra file contract:
 * Purpose: `COMPOSE_SSH`, the fixed settings of a Compose environment that runs on a Docker host the deploy reaches over
 *          SSH (`targets.compose.hosts.<env>`, STA-3273): the folder the host keeps each project under when the runway
 *          names none, the SSH port when it names none, the SSH times every call takes, the host's layout below that
 *          folder (`<directory>/<project>/<env>/` holds the environment's build folder, its Compose folder and its
 *          deploy lock), the files of the Compose folder a deploy mirrors to the host and the record files it reads
 *          back first, the byte that separates files in one read, and how long verify waits for its forwarded ports.
 * Boundary: constant names and numbers only. The host, its SSH user and its public host key are runway data, and no
 *           credential is ever one: the deploy job's SSH agent holds the private key (ADR 0173). The secrets file is
 *           never mirrored: it lives on the host only (`stackra runway compose secrets` writes it there).
 * Runtime: isomorphic
 * Governing contract: ADR 0352 (decision 3: Compose is a provider); ADR 0173 (no secret in a runway); STA-3273.
 */
import { COMPOSE_DEPLOY } from "#core/constants/compose-deploy.constant";

/** The SSH settings of a Compose host. */
export const COMPOSE_SSH = Object.freeze({
  /** The folder the host keeps each project's folders under (`<directory>/<project>/`) when the runway names none. */
  directory: "/srv/stackra",
  /** The SSH port when the runway names none. */
  port: 22,
  /** How long one SSH connection may take to open, in seconds. */
  connectTimeoutSeconds: 20,
  /** How often SSH asks a quiet host whether it is still there, in seconds (a long build prints nothing for a while). */
  serverAliveSeconds: 30,
  /** The environment's build folder on the host, below `<directory>/<project>/<env>/` (`.stackra/build/app` here). */
  buildFolder: "build",
  /** The environment's Compose folder on the host, below the same (`.stackra/deploy/compose/<env>` here). */
  composeFolder: "compose",
  /** The folder whose creation takes the environment's deploy lock on the host, below the same. */
  lockFolder: "deploy.lock",
  /** The file in the lock folder that says which deploy holds it. */
  lockHolderFile: "holder",
  /**
   * What a deploy mirrors from this machine's Compose folder to the host's: every file Runway writes there, so a file
   * Runway removed here (a pin a new build cleared) goes there too. The secrets file is not one of them.
   */
  mirrored: Object.freeze([
    COMPOSE_DEPLOY.composeFile,
    COMPOSE_DEPLOY.rolesFile,
    COMPOSE_DEPLOY.runtimeConfigFile,
    COMPOSE_DEPLOY.imageFile,
    COMPOSE_DEPLOY.pinFile,
    COMPOSE_DEPLOY.stateFile,
    COMPOSE_DEPLOY.deploysFile,
    COMPOSE_DEPLOY.dockerfilesFolder,
  ]),
  /**
   * The record files of the Compose folder a deploy reads back from the host before it acts, so a new runner sees
   * what the host ran: what the last good `up` ran, the deploy history, the last build, the pin, and the Compose file
   * the group runs from (so `down` from another machine stops what the host runs; an `up` renders it again).
   */
  records: Object.freeze([
    COMPOSE_DEPLOY.stateFile,
    COMPOSE_DEPLOY.deploysFile,
    COMPOSE_DEPLOY.imageFile,
    COMPOSE_DEPLOY.pinFile,
    COMPOSE_DEPLOY.composeFile,
  ]),
  /** The byte that separates files in one read: the ASCII record separator, which JSON never holds raw. */
  separator: "\u001E",
  /** How long verify waits for its forwarded ports to accept a connection, in seconds. */
  tunnelSeconds: 15,
});

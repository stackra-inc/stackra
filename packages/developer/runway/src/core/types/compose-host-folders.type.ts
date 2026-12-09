/**
 * Stackra file contract:
 * Purpose: `ComposeHostFolders`, where one environment of a project lives on its Compose host (STA-3273), as
 *          `composeHostFoldersOf` lays it out below the host's folder: the environment's folder, its build folder, its
 *          Compose folder (which also holds the secrets file the owner writes), its deploy lock and the lock's holder file.
 * Boundary: type only; absolute paths on the host, never on this machine.
 * Runtime: isomorphic
 * Governing contract: ADR 0352 (decision 3); STA-3273.
 */

/** One environment's folders on its host. */
export type ComposeHostFolders = {
  /** The host's folder for every project (`targets.compose.hosts.<env>.directory`): the owner makes it. */
  readonly base: string;
  /** `<base>/<project>/<env>`: everything of this environment, made by the deploy. */
  readonly environment: string;
  /** `<environment>/build`: the build folder the deploy sends, replaced on each deploy. */
  readonly build: string;
  /** `<environment>/compose`: the Compose file, the records and the secrets file. */
  readonly compose: string;
  /** `<environment>/deploy.lock`: present while a deploy of the environment runs. */
  readonly lock: string;
  /** `<lock>/holder`: which deploy holds the lock. */
  readonly holder: string;
};

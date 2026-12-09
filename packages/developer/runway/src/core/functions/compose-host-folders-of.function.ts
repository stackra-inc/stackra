/**
 * Stackra file contract:
 * Purpose: `composeHostFoldersOf(host, project)`, the layout of one environment on its Compose host (STA-3273):
 *          `<directory>/<project>/<env>/` holds `build/` (the build folder each deploy sends), `compose/` (the Compose
 *          file, the records and the secrets file) and `deploy.lock/` (one deploy of the environment at a time). Each
 *          environment has its own folder, so staging and production on one host never share a build folder.
 * Boundary: pure; paths only. Throws `RunwayUnresolvedError` for a project name that is not one lower-case path part
 *           (the root runway's schema allows no other).
 * Runtime: isomorphic
 * Governing contract: ADR 0352 (decision 3); STA-3273.
 */
import { COMPOSE_SSH } from "#core/constants/compose-ssh.constant";
import { RunwayUnresolvedError } from "#core/errors/runway-unresolved.error";
import type { ComposeHost } from "#core/types/compose-host.type";
import type { ComposeHostFolders } from "#core/types/compose-host-folders.type";

/** A project name as the root runway allows it: one lower-case path part. */
const PROJECT = /^[a-z][a-z0-9-]*$/;

/**
 * The folders of `host.environment` for `project` on `host`.
 *
 * @throws RunwayUnresolvedError when `project` is not a lower-case name.
 * @example
 * composeHostFoldersOf({ directory: "/srv/stackra", environment: "production" }, "acme").compose;
 * // "/srv/stackra/acme/production/compose"
 */
export function composeHostFoldersOf(
  host: Pick<ComposeHost, "directory" | "environment">,
  project: string,
): ComposeHostFolders {
  if (!PROJECT.test(project))
    throw new RunwayUnresolvedError(
      `the project name ${JSON.stringify(project)} cannot name a folder on the Compose host: use a lower-case name`,
    );
  const environment = `${host.directory}/${project}/${host.environment}`;
  const lock = `${environment}/${COMPOSE_SSH.lockFolder}`;
  return {
    base: host.directory,
    environment,
    build: `${environment}/${COMPOSE_SSH.buildFolder}`,
    compose: `${environment}/${COMPOSE_SSH.composeFolder}`,
    lock,
    holder: `${lock}/${COMPOSE_SSH.lockHolderFile}`,
  };
}

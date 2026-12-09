/**
 * Stackra file contract:
 * Purpose: `onComposeHost(host, local, options, work)`, one Compose step run against an environment's host over SSH
 *          (STA-3273), as `ComposeProviderDriver` and the `stackra runway compose` commands run it:
 *          1. opens the connection (`openComposeHost`, which pins the runway's host key);
 *          2. takes the environment's deploy lock on the host, so two deploys from two machines never interleave;
 *          3. reads the host's records into this machine's Compose folder (and the build facts when asked), so the step
 *             acts on what the host ran, not on what this machine last saw;
 *          4. runs `work` with the connection, whose `run` sends the step's `docker` calls to the host;
 *          5. once `work` succeeded, mirrors the Compose folder back (the records it wrote: the image, the state, the
 *             deploy history);
 *          6. releases the lock and removes the pinned known-hosts file, whether `work` succeeded or not.
 * Boundary: every call reaches the host through the connection; nothing here reads a secret value. A lock that cannot be
 *           released is logged as a warning and the step's own result or error stands: the next deploy then names the
 *           lock folder to remove.
 * Runtime: node
 * Governing contract: ADR 0352 (decision 3); ADR 0173; STA-3273.
 */
import type { ComposeHost } from "#core/types/compose-host.type";
import { openComposeHost } from "#node/functions/open-compose-host.function";
import type { ComposeHostConnection } from "#node/types/compose-host-connection.type";

/**
 * Runs `work` on `host` with the environment's deploy lock held.
 *
 * @param host - the environment's host (`composeHostOf`).
 * @param local - the repository root and the project, whose `.stackra` folders map to the host's.
 * @param options - who holds the lock (written to the host's lock folder), whether to read the host's build facts too
 *                  (a step that acts on the host's last build: up, down, smoke, rollback), where progress lines go, and
 *                  the opener (`openComposeHost`; a test replaces it).
 * @param work - the step, given the open connection.
 * @returns what `work` returns.
 * @throws RunwayUnresolvedError when the host has no writable project folder or another deploy holds the lock, and
 *         whatever `work` or a transfer throws.
 * @example
 * await onComposeHost(host, { root, project: "acme" }, { holder: `deploy of ${sha}` }, async (connection) =>
 *   composeUp(readComposeContext(root, "production"), { run: connection.run, log: console.log }),
 * );
 */
export async function onComposeHost<T>(
  host: ComposeHost,
  local: { readonly root: string; readonly project: string },
  options: {
    readonly holder: string;
    readonly facts?: boolean;
    readonly log?: (line: string) => void;
    readonly open?: typeof openComposeHost;
  },
  work: (connection: ComposeHostConnection) => Promise<T>,
): Promise<T> {
  const log = options.log ?? (() => undefined);
  const connection = (options.open ?? openComposeHost)(host, local, { log });
  try {
    await connection.lock(options.holder);
    try {
      await connection.pullRecords({ facts: options.facts === true });
      const result = await work(connection);
      await connection.pushCompose();
      return result;
    } finally {
      await connection.unlock().catch((error: unknown) => {
        log(
          `warning: the deploy lock on ${connection.destination} was not released (${error instanceof Error ? error.message : String(error)}): remove ${connection.folders.lock} before the next deploy`,
        );
      });
    }
  } finally {
    connection.close();
  }
}

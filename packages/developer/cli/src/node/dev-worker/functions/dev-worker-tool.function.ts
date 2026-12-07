/**
 * Stackra file contract:
 * Purpose: `devWorkerTool(options)`, the one process a local Workers dev run starts: `wrangler dev` on the dev config
 *          `stackra dev` wrote (`WORKER_SERVICE_FILES.dev`) in the service folder, on this machine's address and the
 *          member's port, with its local state under the workspace (`DEV_WORKER_DEFAULTS.persistTo`, so Durable
 *          Objects, queues, KV and R2 keep their data between runs), with `--test-scheduled` (the route the dev Cron
 *          Triggers are fired on), and with the database URL in the variable `wrangler dev` reads a Hyperdrive
 *          binding's local connection string from (`WORKER_DEV_SETTINGS.hyperdriveLocalVariablePrefix` and the
 *          binding). `wrangler dev` reloads the Worker when its sources or its config change (hot reload).
 * Boundary: pure; builds a `ToolRun` and starts nothing. The URL travels only in the process environment, never in an
 *           argument or a file. Messages name the process by `DEV_WORKER_DEFAULTS.label`.
 * Runtime: node
 * Governing contract: ADR 0542 (decisions 1, 3 and 11); ADR 0295 (decision 5: tools read the configs gen and Runway
 *                     write); plan item A48 (the label); STA-3294 (Q10).
 */
import { join } from "node:path";

import { WORKER_DEV_SETTINGS, WORKER_SERVICE_FILES } from "@stackra/runway";

import { DEV_WORKER_DEFAULTS } from "#node/dev-worker/constants/dev-worker-defaults.constant";
import type { ToolRun } from "#node/types/tool-run.type";

/**
 * The `wrangler dev` run of a Workers service.
 *
 * @param options - the workspace `root`, the service's `memberRoot`, the `port` it serves on, and the Hyperdrive
 *                  `database` binding with the `url` it reaches (none for a service without a database).
 * @example
 * devWorkerTool({ root, memberRoot, port: 4000, database: { binding: "HYPERDRIVE", url } });
 * // { command: "wrangler", args: ["dev", "--config", ".stackra/worker/wrangler.dev.jsonc", …], env: { CLOUDFLARE_HYPERDRIVE_LOCAL_CONNECTION_STRING_HYPERDRIVE: url } }
 */
export function devWorkerTool(options: {
  readonly root: string;
  readonly memberRoot: string;
  readonly port: number;
  readonly database?: { readonly binding: string; readonly url: string } | undefined;
}): ToolRun {
  const { database } = options;
  return {
    command: DEV_WORKER_DEFAULTS.command,
    args: [
      "dev",
      "--config",
      WORKER_SERVICE_FILES.dev,
      "--ip",
      DEV_WORKER_DEFAULTS.host,
      "--port",
      String(options.port),
      "--persist-to",
      join(options.root, DEV_WORKER_DEFAULTS.persistTo),
      "--test-scheduled",
    ],
    cwd: options.memberRoot,
    ...(database === undefined
      ? {}
      : {
          env: {
            [`${WORKER_DEV_SETTINGS.hyperdriveLocalVariablePrefix}${database.binding}`]:
              database.url,
          },
        }),
    label: DEV_WORKER_DEFAULTS.label,
  };
}
